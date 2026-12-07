import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import type { DB } from "@/db/client";
import { auditLogs, transactions } from "@/db/schema";
import {
  createAdjustment, createTransaction, deleteTransaction, listTransactions, listTrash,
  restoreTransaction, updateTransaction,
} from "@/server/transactions";
import { createWallet, deleteWallet, getWalletBalance, listWallets, setWalletArchived, updateWallet } from "@/server/wallets";
import { getDashboard } from "@/server/dashboard";
import { reconcile } from "@/server/reconcile";
import { createTestUser, daysAgo, expectError, setupTestDb, today } from "./helpers";

let db: DB;
let close: () => Promise<void>;
let u: Awaited<ReturnType<typeof createTestUser>>;

beforeAll(async () => ({ db, close } = await setupTestDb()));
afterAll(async () => close());
beforeEach(async () => {
  u = await createTestUser(db);
});

const wallet = (name: string, opening: number | string = 0, extra: Record<string, unknown> = {}) =>
  createWallet(db, u.id, { workspaceId: u.workspaceId, name, walletType: "cash", openingBalance: opening, openingDate: daysAgo(200), ...extra });

const expense = (walletId: string, amount: unknown, extra: Record<string, unknown> = {}) =>
  createTransaction(db, u.id, { walletId, type: "expense", amount, categoryId: u.cat("Makanan"), date: today(), time: "00:01", ...extra });

const income = (walletId: string, amount: unknown, extra: Record<string, unknown> = {}) =>
  createTransaction(db, u.id, { walletId, type: "income", amount, categoryId: u.cat("Gaji", "income"), date: today(), time: "00:01", ...extra });

describe("Wallet dan saldo (bagian 2)", () => {
  it("TC-020 saldo awal tercatat sebagai ledger opening", async () => {
    const before = (await getDashboard(db, u.id)).totalBalance;
    const w = await wallet("Jago", "1.000.000");
    expect(await getWalletBalance(db, u.id, w.id)).toBe(1_000_000);
    const opening = await db.select().from(transactions).where(and(eq(transactions.walletId, w.id), eq(transactions.type, "opening")));
    expect(opening).toHaveLength(1);
    expect((await getDashboard(db, u.id)).totalBalance - before).toBe(1_000_000);
  });

  it("TC-021 expense mengurangi saldo dan menambah pengeluaran bulan ini", async () => {
    const w = await wallet("Cash", 300_000);
    const d0 = await getDashboard(db, u.id);
    await expense(w.id, "25.000");
    expect(await getWalletBalance(db, u.id, w.id)).toBe(275_000);
    const d1 = await getDashboard(db, u.id);
    expect(d1.expense - d0.expense).toBe(25_000);
    expect(d1.income).toBe(d0.income);
  });

  it("TC-022/TC-023/TC-061 hapus lalu pulihkan", async () => {
    const w = await wallet("BCA", 500_000);
    const t = await income(w.id, 100_000);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(600_000);
    await deleteTransaction(db, u.id, t.id);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(500_000);
    expect((await listTrash(db, u.id)).map((x) => x.id)).toContain(t.id);
    const log = await db.select().from(auditLogs).where(and(eq(auditLogs.entityId, t.id), eq(auditLogs.action, "delete")));
    expect(log).toHaveLength(1);
    expect((log[0].beforeData as { amount: number }).amount).toBe(100_000);
    await restoreTransaction(db, u.id, t.id);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(600_000);
    expect((await listTrash(db, u.id)).map((x) => x.id)).not.toContain(t.id);
  });

  it("TC-024 edit nominal transaksi 3 bulan lalu", async () => {
    const w = await wallet("Mandiri", 1_000_000);
    const t = await expense(w.id, 50_000, { date: daysAgo(90) });
    await updateTransaction(db, u.id, t.id, { expectedVersion: t.version, amount: 80_000 });
    expect(await getWalletBalance(db, u.id, w.id)).toBe(920_000);
  });

  it("TC-025 pindah wallet lewat edit", async () => {
    const a = await wallet("A", 100_000);
    const b = await wallet("B", 100_000);
    const t = await expense(a.id, 40_000);
    expect(await getWalletBalance(db, u.id, a.id)).toBe(60_000);
    await updateTransaction(db, u.id, t.id, { expectedVersion: t.version, walletId: b.id });
    expect(await getWalletBalance(db, u.id, a.id)).toBe(100_000);
    expect(await getWalletBalance(db, u.id, b.id)).toBe(60_000);
  });

  it("TC-026 ubah saldo awal setelah ada transaksi", async () => {
    const w = await wallet("Tabungan", 1_000_000);
    await expense(w.id, 100_000);
    await updateWallet(db, u.id, w.id, { openingBalance: "1.500.000" });
    expect(await getWalletBalance(db, u.id, w.id)).toBe(1_400_000);
    await updateWallet(db, u.id, w.id, { openingBalance: 0 });
    expect(await getWalletBalance(db, u.id, w.id)).toBe(-100_000);
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("TC-027 saldo awal negatif (kartu kredit)", async () => {
    const w = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "Kartu Kredit", walletType: "credit", openingBalance: "-2.000.000", openingDate: today() });
    expect(await getWalletBalance(db, u.id, w.id)).toBe(-2_000_000);
    const [op] = await db.select().from(transactions).where(and(eq(transactions.walletId, w.id), eq(transactions.type, "opening")));
    expect(op.direction).toBe(-1);
    expect(op.amount).toBe(2_000_000);
    const listed = (await listWallets(db, u.id)).find((x) => x.id === w.id)!;
    expect(listed.negativeWarning).toBe(false); // kartu kredit wajar negatif
  });

  it("TC-028 saldo negatif tetap tersimpan + peringatan", async () => {
    const w = await wallet("Dompet", 10_000);
    await expense(w.id, 25_000);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(-15_000);
    expect((await listWallets(db, u.id)).find((x) => x.id === w.id)!.negativeWarning).toBe(true);
  });

  it("TC-029/030/031/032 adjustment", async () => {
    const w = await wallet("BRI", 1_000_000);
    const d0 = await getDashboard(db, u.id);
    await expectError(createAdjustment(db, u.id, { walletId: w.id, actualBalance: "950.000", reason: "  " }), "VALIDATION", "alasan");
    await expectError(createAdjustment(db, u.id, { walletId: w.id, actualBalance: "1.000.000", reason: "cek" }), "VALIDATION", "tidak ada selisih");
    const adj = await createAdjustment(db, u.id, { walletId: w.id, actualBalance: "950.000", reason: "Cek mutasi" });
    expect(adj).toMatchObject({ type: "adjustment", amount: 50_000, direction: -1 });
    expect(await getWalletBalance(db, u.id, w.id)).toBe(950_000);
    const d1 = await getDashboard(db, u.id);
    expect([d1.income, d1.expense]).toEqual([d0.income, d0.expense]);
  });

  it("TC-034 wallet tidak masuk total", async () => {
    const d0 = await getDashboard(db, u.id);
    await wallet("Investasi", 5_000_000, { includeInTotal: false });
    expect((await getDashboard(db, u.id)).totalBalance).toBe(d0.totalBalance);
  });

  it("TC-035/036/088 wallet diarsip", async () => {
    const w = await wallet("Lama", 100_000);
    const t = await expense(w.id, 1_000);
    await setWalletArchived(db, u.id, w.id, true);
    expect((await listWallets(db, u.id)).map((x) => x.id)).not.toContain(w.id);
    expect((await listWallets(db, u.id, { includeArchived: true })).map((x) => x.id)).toContain(w.id);
    expect((await listTransactions(db, u.id, { walletId: w.id })).items.map((x) => x.id)).toContain(t.id);
    await expectError(expense(w.id, 1_000), "VALIDATION", "diarsipkan");
  });

  it("TC-037/038 hapus wallet (hanya boleh jika 0 transaksi & saldo Rp0)", async () => {
    const used = await wallet("Dipakai", 100_000);
    const t = await expense(used.id, 5_000);
    await deleteTransaction(db, u.id, t.id); // di Sampah tetap dihitung "punya transaksi"
    await expectError(deleteWallet(db, u.id, used.id), "CONFLICT", "arsip");

    // Wallet belum punya transaksi tapi masih bersaldo awal ≠ Rp0 -> ditolak hard delete
    const withBalance = await wallet("Bersaldo", 50_000);
    await expectError(deleteWallet(db, u.id, withBalance.id), "CONFLICT", "saldo");

    // Setelah saldonya dikosongkan ke Rp0 -> boleh dihapus permanen
    await updateWallet(db, u.id, withBalance.id, { openingBalance: 0 });
    await deleteWallet(db, u.id, withBalance.id);
    expect((await listWallets(db, u.id, { includeArchived: true })).map((x) => x.id)).not.toContain(withBalance.id);

    // Wallet baru tanpa transaksi & saldo Rp0 -> langsung boleh dihapus permanen
    const empty = await wallet("Kosong", 0);
    await deleteWallet(db, u.id, empty.id);
    expect((await listWallets(db, u.id, { includeArchived: true })).map((x) => x.id)).not.toContain(empty.id);
  });

  it("TC-038b arsip semua wallet: 0 wallet aktif, saldo historis terpisah, laporan tetap akurat & bisa diaktifkan lagi", async () => {
    const w = await wallet("BCA Lama", 200_000);
    await createTransaction(db, u.id, {
      type: "income",
      walletId: w.id,
      categoryId: u.cat("Gaji", "income"),
      amount: 1_000_000,
      date: today(),
    });
    await expense(w.id, 300_000);

    // Arsipkan satu-satunya wallet -> 0 wallet aktif
    await setWalletArchived(db, u.id, w.id, true);
    const dashArchived = await getDashboard(db, u.id);
    expect(dashArchived.wallets).toHaveLength(0);
    expect(dashArchived.totalBalance).toBe(0);
    expect(dashArchived.archivedWalletsCount).toBe(1);
    expect(dashArchived.archivedBalance).toBe(900_000);
    // Laporan historis bulan berjalan tetap utuh
    expect(dashArchived.income).toBe(1_000_000);
    expect(dashArchived.expense).toBe(300_000);
    expect(dashArchived.net).toBe(700_000);

    // Aktifkan kembali -> saldo kembali ke Total Saldo Wallet Aktif tanpa selisih
    await setWalletArchived(db, u.id, w.id, false);
    const dashRestored = await getDashboard(db, u.id);
    expect(dashRestored.wallets).toHaveLength(1);
    expect(dashRestored.totalBalance).toBe(900_000);
    expect(dashRestored.archivedWalletsCount).toBe(0);
    expect(dashRestored.archivedBalance).toBe(0);
    expect((await reconcile(db)).ok).toBe(true);
  });

  it("TC-039/040 nama wallet", async () => {
    await wallet("BCA");
    await expectError(wallet("bca"), "VALIDATION", "sudah dipakai");
    await expectError(wallet(" BCA "), "VALIDATION", "sudah dipakai");
    await expectError(wallet("   "), "VALIDATION", "wajib");
    await expectError(wallet("x".repeat(51)), "VALIDATION", "50");
    const other = await wallet("BNI");
    await expectError(updateWallet(db, u.id, other.id, { name: "Bca" }), "VALIDATION", "sudah dipakai");
  });

  it("TC-041 saldo awal setelah transaksi pertama → peringatan", async () => {
    const w = await wallet("Baru", 100_000);
    await expense(w.id, 1_000, { date: daysAgo(300) });
    expect((await listWallets(db, u.id)).find((x) => x.id === w.id)!.openingAfterFirstTx).toBe(true);
  });
});

describe("Transaksi (bagian 3)", () => {
  it("TC-050 income", async () => {
    const w = await wallet("Gaji", 0);
    await income(w.id, "8.000.000");
    expect(await getWalletBalance(db, u.id, w.id)).toBe(8_000_000);
  });

  it("TC-006..012 nominal salah ditolak di server", async () => {
    const w = await wallet("W", 0);
    for (const bad of ["", "0", "-5000", "1000000000000", "abc", "25000,50", 12.5, null, undefined]) {
      await expectError(expense(w.id, bad), "VALIDATION");
    }
    expect((await listTransactions(db, u.id, { walletId: w.id })).count).toBe(0);
  });

  it("TC-051..054 kategori", async () => {
    const w = await wallet("W", 0);
    await expectError(createTransaction(db, u.id, { walletId: w.id, type: "income", amount: 1000, categoryId: "", date: today() }), "VALIDATION", "wajib");
    await expectError(income(w.id, 1000, { categoryId: u.cat("Makanan") }), "VALIDATION", "pengeluaran");
    const other = await createTestUser(db, "Siti");
    await expectError(expense(w.id, 1000, { categoryId: other.cat("Makanan") }), "VALIDATION", "tidak ditemukan");
  });

  it("TC-055..058 tanggal", async () => {
    const w = await wallet("W", 0);
    expect((await expense(w.id, 1000, { date: daysAgo(400) })).status).toBe("cleared");
    const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    expect((await expense(w.id, 1000, { date: future })).status).toBe("pending");
    const tooFar = new Date(Date.now() + 400 * 86400000).toISOString().slice(0, 10);
    await expectError(expense(w.id, 1000, { date: tooFar }), "VALIDATION", "1 tahun");
    await expectError(expense(w.id, 1000, { date: "" }), "VALIDATION", "wajib");
    await expectError(expense(w.id, 1000, { date: "2026-02-31" }), "VALIDATION", "tidak valid");
    await expectError(expense(w.id, 1000, { date: "kemarin" }), "VALIDATION", "tidak valid");
  });

  it("TC-059 deskripsi > 200 karakter", async () => {
    const w = await wallet("W", 0);
    await expectError(expense(w.id, 1000, { description: "a".repeat(201) }), "VALIDATION", "200");
    await expense(w.id, 1000, { description: "a".repeat(200) });
  });

  it("TC-060 klik ganda = 1 transaksi (berurutan dan bersamaan)", async () => {
    const w = await wallet("W", 100_000);
    const key = crypto.randomUUID();
    const a = await expense(w.id, 10_000, { idempotencyKey: key });
    const b = await expense(w.id, 10_000, { idempotencyKey: key });
    expect(b.id).toBe(a.id);
    const key2 = crypto.randomUUID();
    const [c, d] = await Promise.all([expense(w.id, 5_000, { idempotencyKey: key2 }), expense(w.id, 5_000, { idempotencyKey: key2 })]);
    expect(c.id).toBe(d.id);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(85_000);
  });

  it("TC-062/063 batas bulan WIB", async () => {
    const w = await wallet("W", 0);
    await expense(w.id, 11_000, { date: "2026-11-30", time: "23:30" });
    await expense(w.id, 22_000, { date: "2026-12-01", time: "00:30" });
    const nov = await getDashboard(db, u.id, { year: 2026, month: 11 });
    const dec = await getDashboard(db, u.id, { year: 2026, month: 12 });
    expect(nov.expense).toBe(11_000);
    expect(dec.expense).toBe(22_000);
  });

  it("TC-064/065 pindah ke wallet workspace lain wajib ganti kategori", async () => {
    // Simulasi workspace kedua (fitur usaha Fase 2) langsung di database.
    const { workspaces, workspaceMembers, categories } = await import("@/db/schema");
    const [ws2] = await db.insert(workspaces).values({ name: "Warung", type: "business", ownerId: u.id }).returning();
    await db.insert(workspaceMembers).values({ workspaceId: ws2.id, userId: u.id, role: "owner" });
    const [cat2] = await db.insert(categories).values({ workspaceId: ws2.id, name: "Bahan Baku", kind: "expense" }).returning();
    const a = await wallet("Pribadi", 100_000);
    const b = await createWallet(db, u.id, { workspaceId: ws2.id, name: "Kas Warung", walletType: "cash", openingDate: today() });
    const t = await expense(a.id, 10_000);
    await expectError(updateTransaction(db, u.id, t.id, { expectedVersion: t.version, walletId: b.id }), "VALIDATION", "kategori");
    const moved = await updateTransaction(db, u.id, t.id, { expectedVersion: t.version, walletId: b.id, categoryId: cat2.id });
    expect(moved.workspaceId).toBe(ws2.id);
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("edit transaksi berkategori arsip: ubah nominal tetap boleh, kategori baru yang diarsip ditolak", async () => {
    const { createCategory, setCategoryArchived } = await import("@/server/categories");
    const w = await wallet("W", 0);
    const c = await createCategory(db, u.id, { workspaceId: u.workspaceId, name: "Lama", kind: "expense" });
    const t = await expense(w.id, 1_000, { categoryId: c.id });
    await setCategoryArchived(db, u.id, c.id, true);
    const t2 = await updateTransaction(db, u.id, t.id, { expectedVersion: t.version, amount: 2_000, categoryId: c.id });
    expect(t2.amount).toBe(2_000);
    const c2 = await createCategory(db, u.id, { workspaceId: u.workspaceId, name: "Arsip2", kind: "expense" });
    await setCategoryArchived(db, u.id, c2.id, true);
    await expectError(updateTransaction(db, u.id, t.id, { expectedVersion: t2.version, categoryId: c2.id }), "VALIDATION", "diarsipkan");
  });

  it("TC-066 edit dengan versi lama ditolak", async () => {
    const w = await wallet("W", 0);
    const t = await expense(w.id, 1_000);
    await updateTransaction(db, u.id, t.id, { expectedVersion: t.version, amount: 2_000 });
    await expectError(updateTransaction(db, u.id, t.id, { expectedVersion: t.version, amount: 3_000 }), "CONFLICT", "berubah");
  });

  it("TC-067 cari tanpa peduli huruf besar/kecil, deskripsi atau catatan", async () => {
    const w = await wallet("W", 0);
    await expense(w.id, 1_000, { description: "INDOMARET Kemang" });
    await expense(w.id, 2_000, { description: "Belanja", notes: "di indomaret" });
    await expense(w.id, 3_000, { description: "Alfamart" });
    await expense(w.id, 4_000, { description: "100%_diskon" });
    const r = await listTransactions(db, u.id, { q: "Indomaret" });
    expect(r.items.map((x) => x.amount).sort()).toEqual([1_000, 2_000]);
    // Karakter khusus pencarian tidak dianggap wildcard.
    expect((await listTransactions(db, u.id, { q: "%" })).items.map((x) => x.amount)).toEqual([4_000]);
  });

  it("TC-068/069 filter gabungan + total = jumlah yang tampil", async () => {
    const a = await wallet("A", 0);
    const b = await wallet("B", 0);
    await expense(a.id, 1_000, { date: daysAgo(1) });
    await expense(a.id, 2_000, { date: daysAgo(40) });
    await expense(a.id, 4_000, { date: daysAgo(1), categoryId: u.cat("Transportasi") });
    await expense(b.id, 8_000, { date: daysAgo(1) });
    const r = await listTransactions(db, u.id, { walletId: a.id, categoryId: u.cat("Makanan"), from: daysAgo(7), to: today() });
    expect(r.items.map((x) => x.amount)).toEqual([1_000]);
    expect(r.totalOut).toBe(r.items.reduce((s, x) => s + x.amount, 0));
    expect(r.count).toBe(r.items.length);
    await expectError(listTransactions(db, u.id, { from: today(), to: daysAgo(3) }), "VALIDATION", "akhir");
  });

  it("TC-070 transaksi terhapus tidak ikut apa pun", async () => {
    const w = await wallet("W", 0);
    const d0 = await getDashboard(db, u.id);
    const t = await expense(w.id, 7_000, { description: "unikxyz" });
    await deleteTransaction(db, u.id, t.id);
    expect((await getDashboard(db, u.id)).expense).toBe(d0.expense);
    expect((await listTransactions(db, u.id, { q: "unikxyz" })).count).toBe(0);
  });

  it("TC-220 audit log create/update/delete/restore", async () => {
    const w = await wallet("Audit", 0);
    const t = await expense(w.id, 1_000);
    await updateTransaction(db, u.id, t.id, { expectedVersion: t.version, amount: 2_000 });
    await deleteTransaction(db, u.id, t.id);
    await restoreTransaction(db, u.id, t.id);
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.entityId, t.id));
    expect(logs.map((l) => l.action).sort()).toEqual(["create", "delete", "restore", "update"]);
    const upd = logs.find((l) => l.action === "update")!;
    expect((upd.beforeData as { amount: number }).amount).toBe(1_000);
    expect((upd.afterData as { amount: number }).amount).toBe(2_000);
    expect(upd.userId).toBe(u.id);
    const wl = await db.select().from(auditLogs).where(eq(auditLogs.entityId, w.id));
    expect(wl.map((l) => l.action)).toContain("create");
  });

  it("TC-221 Sampah > 30 hari tidak tampil, audit log tetap ada", async () => {
    const w = await wallet("Lama31", 0);
    const t = await expense(w.id, 1_000);
    await deleteTransaction(db, u.id, t.id);
    await db.update(transactions).set({ deletedAt: new Date(Date.now() - 31 * 86400000) }).where(eq(transactions.id, t.id));
    expect((await listTrash(db, u.id)).map((x) => x.id)).not.toContain(t.id);
    expect((await db.select().from(auditLogs).where(eq(auditLogs.entityId, t.id))).length).toBeGreaterThanOrEqual(2);
  });

  it("TC-202/203 kategori terbesar urut, transaksi terakhir tanpa yang terhapus", async () => {
    const w = await wallet("Urut", 0);
    await expense(w.id, 5_000, { categoryId: u.cat("Transportasi") });
    await expense(w.id, 9_000, { categoryId: u.cat("Hiburan") });
    const del = await expense(w.id, 1_000, { categoryId: u.cat("Kesehatan"), time: "00:02" });
    await deleteTransaction(db, u.id, del.id);
    const d = await getDashboard(db, u.id);
    const totals = d.topCategories.map((c) => c.total);
    expect([...totals].sort((a, b) => b - a)).toEqual(totals);
    expect(d.topCategories.length).toBeLessThanOrEqual(5);
    expect(d.recent.map((r) => r.id)).not.toContain(del.id);
    expect(d.recent.length).toBeLessThanOrEqual(5);
  });

  it("TC-033 rekonsiliasi bersih setelah semua operasi", async () => {
    expect((await reconcile(db)).problems).toEqual([]);
  });
});
