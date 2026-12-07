import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { DB } from "@/db/client";
import { auditLogs, categories, workspaces } from "@/db/schema";
import { createBusinessWorkspace, renameWorkspace, getWorkspaceFor } from "@/server/workspaces";
import { createCategory, updateCategory } from "@/server/categories";
import { createWallet, getWalletBalance } from "@/server/wallets";
import {
  createAdjustment, createTransaction, createTransfer, deleteTransfer, ownerLoanOutstanding, restoreTransfer, updateTransfer,
} from "@/server/transactions";
import { getDashboard } from "@/server/dashboard";
import { computeProfitLoss, getBusinessOverview } from "@/server/business";
import { reconcile } from "@/server/reconcile";
import { createTestUser, daysAgo, expectError, setupTestDb } from "./helpers";

let db: DB;
let close: () => Promise<void>;
let u: Awaited<ReturnType<typeof createTestUser>>;
let biz: { id: string };
let bca: { id: string };
let kas: { id: string };
let rek: { id: string };

const NOV = "2026-11-10";
const nov = { year: 2026, month: 11 };
const now = () => daysAgo(0);

async function bizCat(name: string, kind: "income" | "expense" = "expense") {
  const rows = await db.select().from(categories).where(eq(categories.workspaceId, biz.id));
  const c = rows.find((r) => r.name === name && r.kind === kind);
  if (!c) throw new Error(`kategori usaha ${name} tidak ada`);
  return c.id;
}

beforeAll(async () => ({ db, close } = await setupTestDb()));
afterAll(async () => close());
beforeEach(async () => {
  u = await createTestUser(db);
  biz = await createBusinessWorkspace(db, u.id, { name: "Warung Kopi" });
  bca = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "BCA Pribadi", walletType: "bank", openingBalance: 10_000_000, openingDate: "2026-10-01" });
  kas = await createWallet(db, u.id, { workspaceId: biz.id, name: "Kas Warung", walletType: "cash", openingBalance: 500_000, openingDate: "2026-10-01" });
  rek = await createWallet(db, u.id, { workspaceId: biz.id, name: "Rekening Usaha", walletType: "bank", openingBalance: 0, openingDate: "2026-10-01" });
});

describe("Workspace Usaha (bagian 11)", () => {
  it("F2-001 workspace usaha + Owner + kategori usaha default dengan kelompok laporan", async () => {
    const ws = await getWorkspaceFor(db, u.id, biz.id);
    expect(ws.type).toBe("business");
    expect(ws.role).toBe("owner");
    const cats = await db.select().from(categories).where(eq(categories.workspaceId, biz.id));
    const g = (n: string) => cats.find((c) => c.name === n)!.reportGroup;
    expect(g("Penjualan")).toBe("revenue");
    expect(g("Bahan Baku")).toBe("cogs");
    expect(g("Gaji Karyawan")).toBe("opex");
    expect(g("Sewa")).toBe("opex");
    expect(g("Pajak")).toBe("tax");
    expect(cats.filter((c) => c.systemKey).map((c) => c.systemKey).sort()).toEqual(["admin_fee", "uncategorized_expense", "uncategorized_income"]);
  });

  it("F2-002/F2-020 wallet usaha masuk total Semua = Pribadi + Usaha", async () => {
    const all = await getDashboard(db, u.id);
    expect(all.totalBalance).toBe(10_500_000);
    const personal = await getDashboard(db, u.id, { workspaceId: u.workspaceId });
    const business = await getDashboard(db, u.id, { workspaceId: biz.id });
    expect(personal.totalBalance + business.totalBalance).toBe(all.totalBalance);
    expect(business.totalBalance).toBe(500_000);
  });

  it("F2-003 nama kosong / terlalu panjang ditolak", async () => {
    await expectError(createBusinessWorkspace(db, u.id, { name: "   " }), "VALIDATION", "wajib");
    await expectError(createBusinessWorkspace(db, u.id, { name: "x".repeat(51) }), "VALIDATION", "50");
  });

  it("F2-004 nama usaha ganda (beda huruf besar/kecil) ditolak", async () => {
    await expectError(createBusinessWorkspace(db, u.id, { name: "warung KOPI" }), "VALIDATION", "sudah punya");
  });

  it("F2-005 ubah nama workspace tercatat di audit log", async () => {
    await renameWorkspace(db, u.id, biz.id, { name: "Kedai Kopi" });
    const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, biz.id));
    expect(ws.name).toBe("Kedai Kopi");
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.entityId, biz.id));
    expect(logs.map((l) => l.action).sort()).toEqual(["create", "update"]);
  });

  it("F2-006 user lain tidak bisa membaca/mengubah workspace usaha", async () => {
    const other = await createTestUser(db, "Lain");
    await expectError(getWorkspaceFor(db, other.id, biz.id), "NOT_FOUND");
    await expectError(renameWorkspace(db, other.id, biz.id, { name: "Curian" }), "NOT_FOUND");
    await expectError(createWallet(db, other.id, { workspaceId: biz.id, name: "X", walletType: "cash", openingDate: now() }), "NOT_FOUND");
    await expectError(getBusinessOverview(db, other.id, biz.id), "NOT_FOUND");
  });

  it("F2-007 kategori baru kelompok HPP; subkategori ikut kelompok induk", async () => {
    const c = await createCategory(db, u.id, { workspaceId: biz.id, name: "Biji Kopi", kind: "expense", reportGroup: "cogs" });
    expect(c.reportGroup).toBe("cogs");
    const sub = await createCategory(db, u.id, { workspaceId: biz.id, name: "Arabika", kind: "expense", parentId: c.id, reportGroup: "opex" });
    expect(sub.reportGroup).toBe("cogs");
    const def = await createCategory(db, u.id, { workspaceId: biz.id, name: "Katering", kind: "income" });
    expect(def.reportGroup).toBe("revenue");
    const personal = await createCategory(db, u.id, { workspaceId: u.workspaceId, name: "Kopi", kind: "expense", reportGroup: "cogs" });
    expect(personal.reportGroup).toBe("personal");
    // Ubah kelompok induk → subkategori ikut.
    await updateCategory(db, u.id, c.id, { reportGroup: "opex" });
    const [s2] = await db.select().from(categories).where(eq(categories.id, sub.id));
    expect(s2.reportGroup).toBe("opex");
  });

  it("F2-008 kategori pemasukan dengan kelompok HPP ditolak", async () => {
    await expectError(createCategory(db, u.id, { workspaceId: biz.id, name: "Aneh", kind: "income", reportGroup: "cogs" }), "VALIDATION", "Omzet");
    await expectError(createCategory(db, u.id, { workspaceId: biz.id, name: "Aneh", kind: "expense", reportGroup: "nggak-ada" }), "VALIDATION");
  });
});

describe("Pemilih konteks dashboard (bagian 12)", () => {
  it("F2-021 konteks Pribadi hanya menghitung wallet Pribadi", async () => {
    await createTransaction(db, u.id, { walletId: bca.id, type: "expense", amount: 40_000, categoryId: u.cat("Makanan"), date: now(), time: "00:01" });
    await createTransaction(db, u.id, { walletId: kas.id, type: "income", amount: 300_000, categoryId: await bizCat("Penjualan", "income"), date: now(), time: "00:01" });
    const p = await getDashboard(db, u.id, { workspaceId: u.workspaceId });
    expect(p.income).toBe(0);
    expect(p.expense).toBe(40_000);
    expect(p.wallets.map((w) => w.name)).toEqual(["BCA Pribadi"]);
    expect(p.recent.every((r) => r.walletName === "BCA Pribadi")).toBe(true);
    const b = await getDashboard(db, u.id, { workspaceId: biz.id });
    expect(b.income).toBe(300_000);
    expect(b.expense).toBe(0);
    const all = await getDashboard(db, u.id);
    expect(all.income).toBe(300_000);
    expect(all.expense).toBe(40_000);
  });

  it("F2-022/F2-023 transfer Pribadi → Usaha: Semua tidak berubah; di Usaha tampil sebagai transfer masuk", async () => {
    const a0 = await getDashboard(db, u.id);
    await createTransfer(db, u.id, { fromWalletId: bca.id, toWalletId: rek.id, amount: 2_000_000, date: now(), time: "00:01" });
    const a1 = await getDashboard(db, u.id);
    expect(a1.totalBalance).toBe(a0.totalBalance);
    expect([a1.income, a1.expense]).toEqual([a0.income, a0.expense]);
    const b = await getDashboard(db, u.id, { workspaceId: biz.id });
    expect(b.income).toBe(0);
    expect(b.transferIn).toBe(2_000_000);
    expect(b.transferOut).toBe(0);
    const p = await getDashboard(db, u.id, { workspaceId: u.workspaceId });
    expect(p.expense).toBe(0);
    expect(p.transferOut).toBe(2_000_000);
  });

  it("F2-024 ID workspace milik user lain diabaikan, tidak ada data bocor", async () => {
    const other = await createTestUser(db, "Lain");
    const d = await getDashboard(db, other.id, { workspaceId: biz.id });
    expect(d.selectedWorkspace).toBeNull();
    expect(d.totalBalance).toBe(0);
    expect(d.wallets).toHaveLength(0);
  });
});

describe("Transfer pribadi ↔ usaha (bagian 13)", () => {
  const tr = (from: { id: string }, to: { id: string }, amount: number, kind: string, date = NOV) =>
    createTransfer(db, u.id, { fromWalletId: from.id, toWalletId: to.id, amount, kind, date, time: "10:00" });

  it("F2-040 setoran modal: omzet tetap, modal disetor & uang pribadi untuk usaha naik", async () => {
    const o0 = await getBusinessOverview(db, u.id, biz.id, nov);
    await tr(bca, rek, 2_000_000, "capital_injection");
    const o1 = await getBusinessOverview(db, u.id, biz.id, nov);
    expect(o1.pl.revenue).toBe(o0.pl.revenue);
    expect(o1.pl.netProfit).toBe(o0.pl.netProfit);
    expect(o1.capitalThisPeriod).toBe(2_000_000);
    expect(o1.personalMoneyInBusiness).toBe(2_000_000);
    expect(await getWalletBalance(db, u.id, rek.id)).toBe(2_000_000);
  });

  it("F2-041 pinjaman pemilik membuat hutang usaha ke pemilik", async () => {
    await tr(bca, rek, 1_000_000, "owner_loan");
    expect(await ownerLoanOutstanding(db, biz.id)).toBe(1_000_000);
    const o = await getBusinessOverview(db, u.id, biz.id, nov);
    expect(o.ownerLoanOutstanding).toBe(1_000_000);
    expect(o.personalMoneyInBusiness).toBe(1_000_000);
  });

  it("F2-042 prive tidak mengubah biaya operasional dan laba", async () => {
    await createTransaction(db, u.id, { walletId: kas.id, type: "income", amount: 1_000_000, categoryId: await bizCat("Penjualan", "income"), date: NOV });
    const o0 = await getBusinessOverview(db, u.id, biz.id, nov);
    await tr(kas, bca, 500_000, "owner_draw");
    const o1 = await getBusinessOverview(db, u.id, biz.id, nov);
    expect(o1.pl.opex).toBe(o0.pl.opex);
    expect(o1.pl.netProfit).toBe(o0.pl.netProfit);
    expect(o1.drawThisPeriod).toBe(500_000);
    expect(o1.personalMoneyInBusiness).toBe(-500_000);
  });

  it("F2-043 pengembalian pinjaman mengurangi hutang ke pemilik", async () => {
    await tr(bca, rek, 1_000_000, "owner_loan");
    await tr(rek, bca, 400_000, "loan_repayment");
    expect(await ownerLoanOutstanding(db, biz.id)).toBe(600_000);
  });

  it("F2-044 pengembalian melebihi sisa hutang ke pemilik ditolak, saldo tidak berubah", async () => {
    await tr(bca, rek, 300_000, "owner_loan");
    const before = await getWalletBalance(db, u.id, rek.id);
    await expectError(tr(rek, bca, 300_001, "loan_repayment"), "VALIDATION", "melebihi");
    expect(await getWalletBalance(db, u.id, rek.id)).toBe(before);
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("F2-045/F2-046 arah salah atau dalam satu workspace ditolak", async () => {
    await expectError(tr(rek, bca, 100_000, "capital_injection"), "VALIDATION", "Pribadi ke wallet Usaha");
    await expectError(tr(bca, rek, 100_000, "owner_draw"), "VALIDATION", "Usaha ke wallet Pribadi");
    await expectError(tr(kas, rek, 100_000, "capital_injection"), "VALIDATION", "Pribadi ke wallet Usaha");
    const jago = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "Jago", walletType: "bank", openingDate: "2026-10-01" });
    await expectError(tr(bca, jago, 100_000, "owner_loan"), "VALIDATION");
  });

  it("F2-045b setoran modal ke usaha milik orang lain tidak mungkin (404)", async () => {
    const other = await createTestUser(db, "Lain");
    await expectError(
      createTransfer(db, other.id, { fromWalletId: bca.id, toWalletId: rek.id, amount: 1, kind: "capital_injection", date: NOV }),
      "NOT_FOUND",
    );
  });

  it("F2-047/F2-048 hapus pinjaman: hutang turun; ditolak kalau sudah dikembalikan sebagian", async () => {
    const loan = await tr(bca, rek, 1_000_000, "owner_loan");
    await deleteTransfer(db, u.id, loan.id);
    expect(await ownerLoanOutstanding(db, biz.id)).toBe(0);
    await restoreTransfer(db, u.id, loan.id);
    expect(await ownerLoanOutstanding(db, biz.id)).toBe(1_000_000);
    const repay = await tr(rek, bca, 400_000, "loan_repayment");
    await expectError(deleteTransfer(db, u.id, loan.id), "VALIDATION", "dikembalikan");
    expect(await ownerLoanOutstanding(db, biz.id)).toBe(600_000);
    // Hapus pengembalian dulu, baru pinjamannya boleh dihapus.
    await deleteTransfer(db, u.id, repay.id);
    await deleteTransfer(db, u.id, loan.id);
    expect(await ownerLoanOutstanding(db, biz.id)).toBe(0);
    // Memulihkan pengembalian tanpa pinjamannya ditolak.
    await expectError(restoreTransfer(db, u.id, repay.id), "VALIDATION", "melebihi");
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("F2-049 jenis transfer tidak dikenal ditolak", async () => {
    await expectError(tr(bca, rek, 1_000, "hadiah"), "VALIDATION", "tidak dikenal");
  });

  it("F2-050 ubah jenis transfer biasa → setoran modal; pinjaman yang dikecilkan di bawah pengembalian ditolak", async () => {
    const t = await tr(bca, rek, 750_000, "regular");
    expect((await getBusinessOverview(db, u.id, biz.id, nov)).capitalThisPeriod).toBe(0);
    await updateTransfer(db, u.id, t.id, { expectedVersion: t.version, kind: "capital_injection" });
    expect((await getBusinessOverview(db, u.id, biz.id, nov)).capitalThisPeriod).toBe(750_000);
    const loan = await tr(bca, rek, 500_000, "owner_loan");
    await tr(rek, bca, 300_000, "loan_repayment");
    await expectError(updateTransfer(db, u.id, loan.id, { expectedVersion: loan.version, amount: 200_000 }), "VALIDATION");
    await expectError(updateTransfer(db, u.id, loan.id, { expectedVersion: loan.version, kind: "regular" }), "VALIDATION");
    expect(await ownerLoanOutstanding(db, biz.id)).toBe(200_000);
  });
});

describe("Ringkasan usaha / laba rugi (bagian 15)", () => {
  it("F2-080 contoh blueprint: laba kotor 11jt, laba bersih 4.320.000", async () => {
    const add = async (type: "income" | "expense", amount: number, cat: string) =>
      createTransaction(db, u.id, { walletId: rek.id, type, amount, categoryId: await bizCat(cat, type), date: NOV, time: "09:00" });
    await add("income", 18_000_000, "Penjualan");
    await add("expense", 7_000_000, "Bahan Baku");
    await add("expense", 4_000_000, "Gaji Karyawan");
    await add("expense", 2_500_000, "Sewa");
    await add("expense", 180_000, "Pajak");
    const o = await getBusinessOverview(db, u.id, biz.id, nov);
    expect(o.pl.revenue).toBe(18_000_000);
    expect(o.pl.cogs).toBe(7_000_000);
    expect(o.pl.grossProfit).toBe(11_000_000);
    expect(o.pl.opex).toBe(6_500_000);
    expect(o.pl.tax).toBe(180_000);
    expect(o.pl.netProfit).toBe(4_320_000);
    expect(o.pl.marginPct).toBe(24);
  });

  it("F2-081 omzet 0 → margin null (tampil —), tidak error", async () => {
    const o = await getBusinessOverview(db, u.id, biz.id, nov);
    expect(o.pl.revenue).toBe(0);
    expect(o.pl.marginPct).toBeNull();
    expect(computeProfitLoss({ revenue: 0, cogs: 100, opex: 0, tax: 0, other_income: 0, other_expense: 0 }).marginPct).toBeNull();
  });

  it("F2-082 subkategori Penjualan ikut omzet", async () => {
    const sub = await createCategory(db, u.id, { workspaceId: biz.id, name: "Kopi Susu", kind: "income", parentId: await bizCat("Penjualan", "income") });
    await createTransaction(db, u.id, { walletId: kas.id, type: "income", amount: 250_000, categoryId: sub.id, date: NOV });
    expect((await getBusinessOverview(db, u.id, biz.id, nov)).pl.revenue).toBe(250_000);
  });

  it("F2-083 transaksi bulan lain tidak masuk", async () => {
    await createTransaction(db, u.id, { walletId: kas.id, type: "income", amount: 900_000, categoryId: await bizCat("Penjualan", "income"), date: "2026-10-31", time: "23:30" });
    await createTransaction(db, u.id, { walletId: kas.id, type: "income", amount: 100_000, categoryId: await bizCat("Penjualan", "income"), date: "2026-11-30", time: "23:30" });
    expect((await getBusinessOverview(db, u.id, biz.id, nov)).pl.revenue).toBe(100_000);
    expect((await getBusinessOverview(db, u.id, biz.id, { year: 2026, month: 10 })).pl.revenue).toBe(900_000);
  });

  it("F2-084 transfer, penyesuaian, saldo awal tidak masuk laba rugi", async () => {
    await createTransfer(db, u.id, { fromWalletId: kas.id, toWalletId: rek.id, amount: 100_000, fee: 2_500, date: NOV });
    await createAdjustment(db, u.id, { walletId: kas.id, actualBalance: 1_000_000, reason: "cek fisik" });
    const o = await getBusinessOverview(db, u.id, biz.id, nov);
    // Hanya biaya admin transfer (Rp2.500, kelompok biaya operasional) yang masuk.
    expect(o.pl.revenue).toBe(0);
    expect(o.pl.opex).toBe(2_500);
    expect(o.pl.netProfit).toBe(-2_500);
  });

  it("F2-085 ringkasan usaha untuk workspace Pribadi ditolak; periode aneh ditolak", async () => {
    await expectError(getBusinessOverview(db, u.id, u.workspaceId), "VALIDATION", "Usaha");
    await expectError(getBusinessOverview(db, u.id, biz.id, { year: 2026, month: 13 }), "VALIDATION");
    await expectError(getBusinessOverview(db, u.id, "bukan-uuid"), "NOT_FOUND");
  });

  it("F2-140 rekonsiliasi bersih setelah skenario campuran", async () => {
    await createTransfer(db, u.id, { fromWalletId: bca.id, toWalletId: rek.id, amount: 1_000_000, kind: "owner_loan", date: NOV });
    await createTransfer(db, u.id, { fromWalletId: rek.id, toWalletId: bca.id, amount: 250_000, kind: "loan_repayment", date: NOV, fee: 2_500 });
    await createTransfer(db, u.id, { fromWalletId: bca.id, toWalletId: kas.id, amount: 500_000, kind: "capital_injection", date: NOV });
    expect(await reconcile(db)).toEqual({ ok: true, problems: [] });
  });
});
