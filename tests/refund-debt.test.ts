import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import type { DB } from "@/db/client";
import { auditLogs, categories, contacts, transactions } from "@/db/schema";
import { createBusinessWorkspace } from "@/server/workspaces";
import { createWallet, getWalletBalance } from "@/server/wallets";
import {
  createAdjustment, createRefund, createTransaction, createTransfer, deleteTransaction, listRefundsOf, restoreTransaction,
  updateTransaction,
} from "@/server/transactions";
import { getDashboard, topExpenseCategories } from "@/server/dashboard";
import { getBusinessOverview } from "@/server/business";
import { createDebt, deleteDebt, getDebtDetail, listDebts, payDebt, updateDebt } from "@/server/debts";
import { listActivity } from "@/server/activity";
import { reconcile } from "@/server/reconcile";
import { currentMonth, monthRange } from "@/lib/dates";
import { createTestUser, daysAgo, expectError, setupTestDb } from "./helpers";

let db: DB;
let close: () => Promise<void>;
let u: Awaited<ReturnType<typeof createTestUser>>;
let biz: { id: string };
let cash: { id: string };
let kas: { id: string };

const NOV = "2026-11-10";
const nov = { year: 2026, month: 11 };
const now = () => daysAgo(0);

async function bizCat(name: string, kind: "income" | "expense" = "expense") {
  const rows = await db.select().from(categories).where(eq(categories.workspaceId, biz.id));
  return rows.find((r) => r.name === name && r.kind === kind)!.id;
}

beforeAll(async () => ({ db, close } = await setupTestDb()));
afterAll(async () => close());
beforeEach(async () => {
  u = await createTestUser(db);
  biz = await createBusinessWorkspace(db, u.id, { name: "Toko Online" });
  cash = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "Cash", walletType: "cash", openingBalance: 1_000_000, openingDate: "2026-10-01" });
  kas = await createWallet(db, u.id, { workspaceId: biz.id, name: "Kas Toko", walletType: "cash", openingBalance: 1_000_000, openingDate: "2026-10-01" });
});

describe("Refund (bagian 14)", () => {
  it("F2-060 refund penjualan: omzet turun, biaya tetap, saldo turun", async () => {
    const sale = await createTransaction(db, u.id, { walletId: kas.id, type: "income", amount: 200_000, categoryId: await bizCat("Penjualan", "income"), date: NOV });
    const before = await getBusinessOverview(db, u.id, biz.id, nov);
    await createRefund(db, u.id, { originalId: sale.id, amount: "50.000", date: NOV });
    const after = await getBusinessOverview(db, u.id, biz.id, nov);
    expect(after.pl.revenue).toBe(before.pl.revenue - 50_000);
    expect(after.pl.opex).toBe(before.pl.opex);
    expect(after.pl.cogs).toBe(before.pl.cogs);
    expect(await getWalletBalance(db, u.id, kas.id)).toBe(1_150_000);
  });

  it("F2-061 refund pengeluaran mengurangi pengeluaran, bukan menambah pemasukan", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: now(), time: "00:01" });
    const d0 = await getDashboard(db, u.id);
    await createRefund(db, u.id, { originalId: exp.id, amount: 30_000, date: now(), time: "00:02" });
    const d1 = await getDashboard(db, u.id);
    expect(d1.expense).toBe(d0.expense - 30_000);
    expect(d1.income).toBe(d0.income);
    expect(await getWalletBalance(db, u.id, cash.id)).toBe(930_000);
  });

  it("F2-062/F2-063 refund melebihi nominal asli (sekali atau bertahap) ditolak", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: NOV });
    await expectError(createRefund(db, u.id, { originalId: exp.id, amount: 100_001, date: NOV }), "VALIDATION", "melebihi");
    await createRefund(db, u.id, { originalId: exp.id, amount: 60_000, date: NOV });
    await expectError(createRefund(db, u.id, { originalId: exp.id, amount: 40_001, date: NOV }), "VALIDATION", "40.000");
    await createRefund(db, u.id, { originalId: exp.id, amount: 40_000, date: NOV });
    const r = await listRefundsOf(db, u.id, exp.id);
    expect(r.total).toBe(100_000);
    expect(r.remaining).toBe(0);
  });

  it("F2-062b dua refund bersamaan tidak bisa sama-sama lolos melebihi nominal", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: NOV });
    const results = await Promise.allSettled([
      createRefund(db, u.id, { originalId: exp.id, amount: 70_000, date: NOV }),
      createRefund(db, u.id, { originalId: exp.id, amount: 70_000, date: NOV }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("F2-064 refund atas transfer / penyesuaian / saldo awal / biaya admin ditolak", async () => {
    const jago = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "Jago", walletType: "bank", openingDate: "2026-10-01" });
    const t = await createTransfer(db, u.id, { fromWalletId: cash.id, toWalletId: jago.id, amount: 10_000, fee: 2_500, date: NOV });
    const legs = await db.select().from(transactions).where(eq(transactions.transferId, t.id));
    await expectError(createRefund(db, u.id, { originalId: legs[0].id, amount: 1_000, date: NOV }), "VALIDATION", "hanya untuk");
    await expectError(createRefund(db, u.id, { originalId: t.feeTransactionId!, amount: 1_000, date: NOV }), "VALIDATION", "Biaya admin");
    const adj = await createAdjustment(db, u.id, { walletId: cash.id, actualBalance: 5, reason: "x" });
    await expectError(createRefund(db, u.id, { originalId: adj.id, amount: 1, date: NOV }), "VALIDATION", "hanya untuk");
    const [opening] = await db.select().from(transactions).where(and(eq(transactions.walletId, cash.id), eq(transactions.type, "opening")));
    await expectError(createRefund(db, u.id, { originalId: opening.id, amount: 1, date: NOV }), "VALIDATION", "hanya untuk");
    // Refund atas refund juga ditolak.
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 10_000, categoryId: u.cat("Belanja"), date: NOV });
    const r = await createRefund(db, u.id, { originalId: exp.id, amount: 5_000, date: NOV });
    await expectError(createRefund(db, u.id, { originalId: r.id, amount: 1_000, date: NOV }), "VALIDATION", "hanya untuk");
  });

  it("F2-065 refund atas transaksi di Sampah ditolak; nominal 0 ditolak", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 10_000, categoryId: u.cat("Belanja"), date: NOV });
    await expectError(createRefund(db, u.id, { originalId: exp.id, amount: 0, date: NOV }), "VALIDATION");
    await deleteTransaction(db, u.id, exp.id);
    await expectError(createRefund(db, u.id, { originalId: exp.id, amount: 1_000, date: NOV }), "VALIDATION", "Sampah");
  });

  it("F2-066 hapus transaksi asli → refund ikut; pulihkan → refund ikut kembali", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: NOV });
    const r = await createRefund(db, u.id, { originalId: exp.id, amount: 30_000, date: NOV });
    expect(await getWalletBalance(db, u.id, cash.id)).toBe(930_000);
    await deleteTransaction(db, u.id, exp.id);
    expect(await getWalletBalance(db, u.id, cash.id)).toBe(1_000_000);
    const [rr] = await db.select().from(transactions).where(eq(transactions.id, r.id));
    expect(rr.deletedAt).not.toBeNull();
    // Refund tidak bisa dipulihkan sendiri saat aslinya di Sampah.
    await expectError(restoreTransaction(db, u.id, r.id), "VALIDATION", "aslinya");
    await restoreTransaction(db, u.id, exp.id);
    expect(await getWalletBalance(db, u.id, cash.id)).toBe(930_000);
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("F2-066b refund yang dihapus sendiri tidak ikut dipulihkan bersama aslinya", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: NOV });
    const r = await createRefund(db, u.id, { originalId: exp.id, amount: 30_000, date: NOV });
    await deleteTransaction(db, u.id, r.id);
    await deleteTransaction(db, u.id, exp.id);
    await restoreTransaction(db, u.id, exp.id);
    expect(await getWalletBalance(db, u.id, cash.id)).toBe(900_000);
  });

  it("F2-067 nominal asli tidak boleh lebih kecil dari total refund", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: NOV });
    await createRefund(db, u.id, { originalId: exp.id, amount: 60_000, date: NOV });
    await expectError(updateTransaction(db, u.id, exp.id, { expectedVersion: exp.version, amount: 59_999 }), "VALIDATION", "refund");
    const ok = await updateTransaction(db, u.id, exp.id, { expectedVersion: exp.version, amount: 60_000 });
    expect(ok.amount).toBe(60_000);
    // Ganti kategori → refund ikut kategori baru.
    await updateTransaction(db, u.id, exp.id, { expectedVersion: ok.version, categoryId: u.cat("Makanan") });
    const [ref] = await db.select().from(transactions).where(eq(transactions.refundOfId, exp.id));
    expect(ref.categoryId).toBe(u.cat("Makanan"));
    // Pindah ke wallet workspace lain ditolak.
    await expectError(
      updateTransaction(db, u.id, exp.id, { expectedVersion: ok.version + 1, walletId: kas.id, categoryId: await bizCat("Sewa") }),
      "VALIDATION", "workspace",
    );
  });

  it("F2-068 refund ke wallet workspace lain ditolak", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: NOV });
    await expectError(createRefund(db, u.id, { originalId: exp.id, walletId: kas.id, amount: 1_000, date: NOV }), "VALIDATION", "workspace");
  });

  it("F2-069 user lain me-refund transaksi user pertama: 404", async () => {
    const other = await createTestUser(db, "Lain");
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: NOV });
    await expectError(createRefund(db, other.id, { originalId: exp.id, amount: 1_000, date: NOV }), "NOT_FOUND");
    await expectError(listRefundsOf(db, other.id, exp.id), "NOT_FOUND");
  });

  it("F2-070 kategori terbesar memperhitungkan refund; klik ganda refund = 1", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 100_000, categoryId: u.cat("Belanja"), date: now(), time: "00:01" });
    await createRefund(db, u.id, { originalId: exp.id, amount: 40_000, date: now(), time: "00:02", idempotencyKey: "rf-1" });
    await createRefund(db, u.id, { originalId: exp.id, amount: 40_000, date: now(), time: "00:02", idempotencyKey: "rf-1" });
    const tz = "Asia/Jakarta";
    const { year, month } = currentMonth(tz);
    const { start, end } = monthRange(year, month, tz);
    const top = await topExpenseCategories(db, [u.workspaceId], start, end);
    expect(top.find((c) => c.name === "Belanja")?.total).toBe(60_000);
  });
});

describe("Hutang piutang (bagian 16)", () => {
  const piutang = (amount: unknown = 1_200_000, extra: Record<string, unknown> = {}) =>
    createDebt(db, u.id, { workspaceId: biz.id, kind: "receivable", contactName: "Pak Andi", amount, issuedOn: NOV, ...extra });

  it("F2-100 catat piutang: status Belum dibayar, saldo tidak berubah", async () => {
    const d = await piutang();
    expect(await getWalletBalance(db, u.id, kas.id)).toBe(1_000_000);
    const { debt } = await getDebtDetail(db, u.id, d.id);
    expect(debt.status).toBe("open");
    expect(debt.remaining).toBe(1_200_000);
    expect(debt.contactName).toBe("Pak Andi");
  });

  it("F2-101/F2-102 bayar sebagian lalu lunas", async () => {
    const d = await piutang();
    const inc0 = (await getBusinessOverview(db, u.id, biz.id, nov)).pl.revenue;
    await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Penerimaan Piutang", "income"), amount: "500rb", date: NOV });
    let { debt } = await getDebtDetail(db, u.id, d.id);
    expect(debt.status).toBe("partial");
    expect(debt.remaining).toBe(700_000);
    expect(await getWalletBalance(db, u.id, kas.id)).toBe(1_500_000);
    expect((await getBusinessOverview(db, u.id, biz.id, nov)).pl.revenue).toBe(inc0 + 500_000);
    await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Penerimaan Piutang", "income"), amount: 700_000, date: NOV });
    ({ debt } = await getDebtDetail(db, u.id, d.id));
    expect(debt.status).toBe("paid");
    expect(debt.remaining).toBe(0);
  });

  it("F2-103 pembayaran melebihi sisa ditolak, tidak ada transaksi tersimpan", async () => {
    const d = await piutang();
    await expectError(
      payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Penjualan", "income"), amount: 1_200_001, date: NOV }),
      "VALIDATION", "melebihi",
    );
    expect(await getWalletBalance(db, u.id, kas.id)).toBe(1_000_000);
  });

  it("F2-103b dua pembayaran bersamaan tidak bisa sama-sama lolos melebihi sisa", async () => {
    const d = await piutang(1_000_000);
    const cat = await bizCat("Penjualan", "income");
    const res = await Promise.allSettled([
      payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount: 600_000, date: NOV }),
      payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount: 600_000, date: NOV }),
    ]);
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("F2-104 bayar hutang supplier = pengeluaran", async () => {
    const d = await createDebt(db, u.id, { workspaceId: biz.id, kind: "payable", contactName: "Supplier Biji", amount: 800_000, issuedOn: NOV });
    await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Bahan Baku"), amount: 300_000, date: NOV });
    expect(await getWalletBalance(db, u.id, kas.id)).toBe(700_000);
    expect((await getBusinessOverview(db, u.id, biz.id, nov)).pl.cogs).toBe(300_000);
    // Kategori pemasukan untuk bayar hutang ditolak.
    await expectError(
      payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Penjualan", "income"), amount: 1, date: NOV }),
      "VALIDATION", "pemasukan",
    );
  });

  it("F2-105 nominal pembayaran 0 / minus / huruf ditolak", async () => {
    const d = await piutang();
    const cat = await bizCat("Penjualan", "income");
    for (const amount of [0, -5000, "abc", ""]) {
      await expectError(payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount, date: NOV }), "VALIDATION");
    }
  });

  it("F2-106 pembayaran ke wallet workspace lain ditolak", async () => {
    const d = await piutang();
    await expectError(
      payDebt(db, u.id, { debtId: d.id, walletId: cash.id, categoryId: u.cat("Gaji", "income"), amount: 1_000, date: NOV }),
      "VALIDATION", "workspace",
    );
  });

  it("F2-107/F2-108 hapus pembayaran → sisa naik; pulihkan yang melebihi ditolak", async () => {
    const d = await piutang(1_000_000);
    const cat = await bizCat("Penjualan", "income");
    const p1 = await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount: 600_000, date: NOV });
    await deleteTransaction(db, u.id, p1.id);
    expect((await getDebtDetail(db, u.id, d.id)).debt.remaining).toBe(1_000_000);
    expect(await getWalletBalance(db, u.id, kas.id)).toBe(1_000_000);
    await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount: 500_000, date: NOV });
    await expectError(restoreTransaction(db, u.id, p1.id), "VALIDATION", "melebihi");
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("F2-109 edit nominal pembayaran melebihi sisa ditolak; pindah workspace ditolak", async () => {
    const d = await piutang(1_000_000);
    const cat = await bizCat("Penjualan", "income");
    const p = await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount: 400_000, date: NOV });
    await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount: 400_000, date: NOV });
    await expectError(updateTransaction(db, u.id, p.id, { expectedVersion: p.version, amount: 600_001 }), "VALIDATION", "melebihi");
    const ok = await updateTransaction(db, u.id, p.id, { expectedVersion: p.version, amount: 600_000 });
    expect(ok.amount).toBe(600_000);
    await expectError(
      updateTransaction(db, u.id, p.id, { expectedVersion: ok.version, walletId: cash.id, categoryId: u.cat("Gaji", "income") }),
      "VALIDATION", "workspace",
    );
  });

  it("F2-110 kecilkan nominal hutang di bawah yang sudah dibayar ditolak", async () => {
    const d = await piutang(1_000_000);
    await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Penjualan", "income"), amount: 400_000, date: NOV });
    await expectError(updateDebt(db, u.id, d.id, { expectedVersion: d.version, amount: 399_999 }), "VALIDATION", "sudah dibayar");
    const ok = await updateDebt(db, u.id, d.id, { expectedVersion: d.version, amount: 400_000, contactName: "Bu Rina" });
    expect(ok.amount).toBe(400_000);
    expect((await getDebtDetail(db, u.id, d.id)).debt.status).toBe("paid");
    await expectError(updateDebt(db, u.id, d.id, { expectedVersion: d.version, amount: 500_000 }), "CONFLICT");
  });

  it("F2-111 hapus hutang yang sudah punya pembayaran ditolak; tanpa pembayaran boleh", async () => {
    const d = await piutang();
    const p = await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Penjualan", "income"), amount: 1_000, date: NOV });
    await expectError(deleteDebt(db, u.id, d.id), "CONFLICT", "pembayaran");
    await deleteTransaction(db, u.id, p.id);
    await deleteDebt(db, u.id, d.id);
    expect(await listDebts(db, u.id)).toHaveLength(0);
    await expectError(getDebtDetail(db, u.id, d.id), "NOT_FOUND");
    // Pembayaran untuk hutang yang sudah dihapus tidak bisa dipulihkan.
    await expectError(restoreTransaction(db, u.id, p.id), "VALIDATION", "dihapus");
  });

  it("F2-112 kontak sama (beda huruf besar/kecil) tidak dobel", async () => {
    await piutang(100_000);
    await piutang(200_000, { contactName: "  pak   ANDI " });
    const rows = await db.select().from(contacts).where(eq(contacts.workspaceId, biz.id));
    expect(rows).toHaveLength(1);
  });

  it("F2-113 user lain tidak bisa membaca/membayar/mengubah hutang user pertama", async () => {
    const d = await piutang();
    const other = await createTestUser(db, "Lain");
    await expectError(getDebtDetail(db, other.id, d.id), "NOT_FOUND");
    await expectError(payDebt(db, other.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Penjualan", "income"), amount: 1, date: NOV }), "NOT_FOUND");
    await expectError(updateDebt(db, other.id, d.id, { expectedVersion: 1, amount: 1 }), "NOT_FOUND");
    await expectError(deleteDebt(db, other.id, d.id), "NOT_FOUND");
    await expectError(createDebt(db, other.id, { workspaceId: biz.id, kind: "payable", contactName: "X", amount: 1, issuedOn: NOV }), "NOT_FOUND");
    expect(await listDebts(db, other.id)).toHaveLength(0);
  });

  it("F2-114 jatuh tempo lewat dan belum lunas ditandai", async () => {
    const d = await piutang(100_000, { dueOn: "2026-11-20" });
    expect((await getDebtDetail(db, u.id, d.id)).debt.overdue).toBe(true);
    const later = await piutang(100_000, { dueOn: "2099-01-01" });
    expect((await getDebtDetail(db, u.id, later.id)).debt.overdue).toBe(false);
  });

  it("F2-115 validasi isian hutang", async () => {
    await expectError(piutang(0), "VALIDATION");
    await expectError(piutang(1_000, { contactName: "  " }), "VALIDATION", "kontak");
    await expectError(piutang(1_000, { kind: "pinjam" }), "VALIDATION");
    await expectError(piutang(1_000, { issuedOn: "2026-02-30" }), "VALIDATION", "Tanggal");
    await expectError(piutang(1_000, { dueOn: "2026-11-01" }), "VALIDATION", "Jatuh tempo");
  });

  it("F2-116 klik Bayar dua kali (kunci sama) = 1 pembayaran", async () => {
    const d = await piutang(1_000_000);
    const cat = await bizCat("Penjualan", "income");
    await Promise.all([
      payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount: 100_000, date: NOV, idempotencyKey: "pay-1" }),
      payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: cat, amount: 100_000, date: NOV, idempotencyKey: "pay-1" }),
    ]);
    expect((await getDebtDetail(db, u.id, d.id)).payments).toHaveLength(1);
    expect(await getWalletBalance(db, u.id, kas.id)).toBe(1_100_000);
  });

  it("F2-087 piutang & hutang berjalan tampil di ringkasan, bukan omzet", async () => {
    await piutang(1_200_000);
    await createDebt(db, u.id, { workspaceId: biz.id, kind: "payable", contactName: "Supplier", amount: 800_000, issuedOn: NOV });
    const o = await getBusinessOverview(db, u.id, biz.id, nov);
    expect(o.receivable).toBe(1_200_000);
    expect(o.receivableCount).toBe(1);
    expect(o.payable).toBe(800_000);
    expect(o.pl.revenue).toBe(0);
  });

  it("hutang pribadi juga bisa (pinjam ke teman)", async () => {
    const d = await createDebt(db, u.id, { workspaceId: u.workspaceId, kind: "payable", contactName: "Teman", amount: 50_000, issuedOn: NOV });
    await payDebt(db, u.id, { debtId: d.id, walletId: cash.id, categoryId: u.cat("Lainnya"), amount: 50_000, date: NOV });
    expect((await getDebtDetail(db, u.id, d.id)).debt.status).toBe("paid");
  });
});

describe("Log aktivitas (bagian 17)", () => {
  it("F2-130/F2-132 log memuat aktivitas terbaru termasuk refund, hutang, pembayaran, workspace", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 10_000, categoryId: u.cat("Belanja"), date: NOV });
    await createRefund(db, u.id, { originalId: exp.id, amount: 1_000, date: NOV });
    const d = await createDebt(db, u.id, { workspaceId: biz.id, kind: "receivable", contactName: "Andi", amount: 5_000, issuedOn: NOV });
    await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Penjualan", "income"), amount: 5_000, date: NOV });
    const { items, workspaces } = await listActivity(db, u.id);
    const types = new Set(items.map((i) => i.entityType));
    for (const t of ["workspace", "wallet", "transaction", "refund", "debt", "debt_payment"]) expect(types.has(t)).toBe(true);
    expect(items[0].createdAt.getTime()).toBeGreaterThanOrEqual(items[items.length - 1].createdAt.getTime());
    expect(items.find((i) => i.entityType === "debt")?.summary).toContain("Andi");
    expect(workspaces).toHaveLength(2);
    const onlyBiz = await listActivity(db, u.id, { workspaceId: biz.id });
    expect(onlyBiz.items.every((i) => i.workspaceName === "Toko Online")).toBe(true);
    // Paging
    const page1 = await listActivity(db, u.id, { limit: 2 });
    expect(page1.items).toHaveLength(2);
    expect(page1.nextBefore).not.toBeNull();
  });

  it("F2-131 user lain tidak melihat log user pertama", async () => {
    await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 10_000, categoryId: u.cat("Belanja"), date: NOV });
    const other = await createTestUser(db, "Lain");
    const res = await listActivity(db, other.id, { workspaceId: biz.id });
    expect(res.items).toHaveLength(0);
    const all = await listActivity(db, other.id);
    const mine = await db.select().from(auditLogs).where(eq(auditLogs.userId, u.id));
    const ids = new Set(mine.map((m) => m.id));
    expect(all.items.some((i) => ids.has(i.id))).toBe(false);
  });

  it("F2-140 rekonsiliasi bersih", async () => {
    const exp = await createTransaction(db, u.id, { walletId: cash.id, type: "expense", amount: 10_000, categoryId: u.cat("Belanja"), date: NOV });
    await createRefund(db, u.id, { originalId: exp.id, amount: 10_000, date: NOV });
    const d = await createDebt(db, u.id, { workspaceId: biz.id, kind: "payable", contactName: "S", amount: 5_000, issuedOn: NOV });
    await payDebt(db, u.id, { debtId: d.id, walletId: kas.id, categoryId: await bizCat("Sewa"), amount: 5_000, date: NOV });
    const active = await db.select().from(transactions).where(isNull(transactions.deletedAt));
    expect(active.length).toBeGreaterThan(0);
    expect(await reconcile(db)).toEqual({ ok: true, problems: [] });
  });
});
