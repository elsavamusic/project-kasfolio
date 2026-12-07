import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, isNull, and } from "drizzle-orm";
import type { DB } from "@/db/client";
import { transactions, transfers } from "@/db/schema";
import {
  createTransfer, deleteTransaction, deleteTransfer, listTransactions, listTrash, restoreTransaction,
  updateTransaction, updateTransfer,
} from "@/server/transactions";
import { createWallet, getWalletBalance, setWalletArchived } from "@/server/wallets";
import { getDashboard, topExpenseCategories } from "@/server/dashboard";
import { reconcile } from "@/server/reconcile";
import { monthRange, currentMonth } from "@/lib/dates";
import { createTestUser, daysAgo, expectError, setupTestDb, today } from "./helpers";

let db: DB;
let close: () => Promise<void>;
let u: Awaited<ReturnType<typeof createTestUser>>;
let bca: { id: string };
let jago: { id: string };

beforeAll(async () => ({ db, close } = await setupTestDb()));
afterAll(async () => close());
beforeEach(async () => {
  u = await createTestUser(db);
  bca = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "BCA", walletType: "bank", openingBalance: 5_000_000, openingDate: daysAgo(30) });
  jago = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "Jago", walletType: "bank", openingBalance: 0, openingDate: daysAgo(30) });
});

const transfer = (amount: unknown, extra: Record<string, unknown> = {}) =>
  createTransfer(db, u.id, { fromWalletId: bca.id, toWalletId: jago.id, amount, date: today(), time: "00:01", ...extra });

const legs = (transferId: string) =>
  db.select().from(transactions).where(and(eq(transactions.transferId, transferId), isNull(transactions.deletedAt)));

describe("Transfer tanpa hitung ganda (bagian 4)", () => {
  it("TC-080 saldo pindah, total dan pemasukan/pengeluaran tetap", async () => {
    const d0 = await getDashboard(db, u.id);
    await transfer("1.000.000");
    expect(await getWalletBalance(db, u.id, bca.id)).toBe(4_000_000);
    expect(await getWalletBalance(db, u.id, jago.id)).toBe(1_000_000);
    const d1 = await getDashboard(db, u.id);
    expect(d1.totalBalance).toBe(d0.totalBalance);
    expect(d1.income).toBe(d0.income);
    expect(d1.expense).toBe(d0.expense);
    expect(d1.net).toBe(d0.net);
  });

  it("TC-081 tepat 2 kaki dengan transfer_id dan nominal sama", async () => {
    const t = await transfer(250_000);
    const l = await legs(t.id);
    expect(l).toHaveLength(2);
    expect(l.map((x) => `${x.type}:${x.direction}:${x.amount}`).sort()).toEqual(["transfer_in:1:250000", "transfer_out:-1:250000"]);
  });

  it("TC-082/TC-204 biaya admin hanya mengurangi sebesar biaya", async () => {
    const d0 = await getDashboard(db, u.id);
    const t = await transfer(1_000_000, { fee: "6.500" });
    expect(await legs(t.id)).toHaveLength(2);
    expect((await legs(t.id)).every((x) => x.amount === 1_000_000)).toBe(true);
    const d1 = await getDashboard(db, u.id);
    expect(d0.totalBalance - d1.totalBalance).toBe(6_500);
    expect(d1.expense - d0.expense).toBe(6_500);
    expect(d1.income).toBe(d0.income);
    const { start, end } = monthRange(currentMonth("Asia/Jakarta").year, currentMonth("Asia/Jakarta").month, "Asia/Jakarta");
    const top = await topExpenseCategories(db, [u.workspaceId], start, end);
    expect(top.find((c) => c.name === "Biaya Admin")?.total).toBe(6_500);
    expect(await getWalletBalance(db, u.id, bca.id)).toBe(3_993_500);
  });

  it("TC-083/TC-084 hapus satu kaki → semua ikut, pulihkan → semua kembali", async () => {
    const t = await transfer(300_000, { fee: 2_500 });
    const [inLeg] = (await legs(t.id)).filter((x) => x.type === "transfer_in");
    await deleteTransaction(db, u.id, inLeg.id);
    expect(await legs(t.id)).toHaveLength(0);
    const [tr] = await db.select().from(transfers).where(eq(transfers.id, t.id));
    expect(tr.deletedAt).not.toBeNull();
    const [fee] = await db.select().from(transactions).where(eq(transactions.id, t.feeTransactionId!));
    expect(fee.deletedAt).not.toBeNull();
    expect(await getWalletBalance(db, u.id, bca.id)).toBe(5_000_000);
    expect(await getWalletBalance(db, u.id, jago.id)).toBe(0);
    // Sampah menampilkan 1 baris untuk transfer itu.
    expect((await listTrash(db, u.id)).filter((x) => x.transferId === t.id)).toHaveLength(1);
    await restoreTransaction(db, u.id, inLeg.id);
    expect(await legs(t.id)).toHaveLength(2);
    expect(await getWalletBalance(db, u.id, bca.id)).toBe(4_697_500);
    expect(await getWalletBalance(db, u.id, jago.id)).toBe(300_000);
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("TC-085 edit nominal transfer → kedua kaki berubah bersamaan, biaya bisa ditambah/dihapus", async () => {
    const t = await transfer(1_000_000);
    const t2 = await updateTransfer(db, u.id, t.id, { expectedVersion: t.version, amount: "750.000", fee: 5_000 });
    expect((await legs(t.id)).every((x) => x.amount === 750_000)).toBe(true);
    expect(await getWalletBalance(db, u.id, bca.id)).toBe(4_245_000);
    expect(await getWalletBalance(db, u.id, jago.id)).toBe(750_000);
    await updateTransfer(db, u.id, t.id, { expectedVersion: t2.version, fee: 0 });
    expect(await getWalletBalance(db, u.id, bca.id)).toBe(4_250_000);
    await expectError(updateTransfer(db, u.id, t.id, { expectedVersion: t.version, amount: 1 }), "CONFLICT");
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("TC-085b edit tujuan transfer", async () => {
    const cash = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "Cash", walletType: "cash", openingDate: today() });
    const t = await transfer(100_000);
    await updateTransfer(db, u.id, t.id, { expectedVersion: t.version, toWalletId: cash.id });
    expect(await getWalletBalance(db, u.id, jago.id)).toBe(0);
    expect(await getWalletBalance(db, u.id, cash.id)).toBe(100_000);
    await expectError(updateTransfer(db, u.id, t.id, { expectedVersion: t.version + 1, toWalletId: bca.id }), "VALIDATION", "berbeda");
  });

  it("TC-086 wallet asal = tujuan ditolak", async () => {
    await expectError(createTransfer(db, u.id, { fromWalletId: bca.id, toWalletId: bca.id, amount: 1000, date: today() }), "VALIDATION", "berbeda");
  });

  it("TC-087 transfer ke wallet user lain ditolak", async () => {
    const other = await createTestUser(db, "Siti");
    const w = await createWallet(db, other.id, { workspaceId: other.workspaceId, name: "Punya Siti", walletType: "bank", openingDate: today() });
    await expectError(createTransfer(db, u.id, { fromWalletId: bca.id, toWalletId: w.id, amount: 1000, date: today() }), "NOT_FOUND");
    expect(await getWalletBalance(db, other.id, w.id)).toBe(0);
  });

  it("TC-088 wallet tujuan diarsip, riwayat tetap", async () => {
    const t = await transfer(10_000);
    await setWalletArchived(db, u.id, jago.id, true);
    const r = await listTransactions(db, u.id, { type: "transfer" });
    expect(r.items.filter((x) => x.transferId === t.id)).toHaveLength(2);
  });

  it("TC-089 gagal di tengah → tidak ada kaki yatim", async () => {
    const before = await db.select().from(transactions);
    await expect(
      createTransfer(db, u.id, { fromWalletId: bca.id, toWalletId: jago.id, amount: 1000, date: today() }, {
        afterFirstLeg: () => { throw new Error("koneksi putus (simulasi)"); },
      }),
    ).rejects.toThrow("koneksi putus");
    const after = await db.select().from(transactions);
    expect(after.length).toBe(before.length);
    expect(await getWalletBalance(db, u.id, bca.id)).toBe(5_000_000);
    expect((await reconcile(db)).problems).toEqual([]);
  });

  it("TC-091 kaki transfer tidak bisa diedit lewat form transaksi biasa", async () => {
    const t = await transfer(10_000, { fee: 1_000 });
    const [out] = (await legs(t.id)).filter((x) => x.type === "transfer_out");
    await expectError(updateTransaction(db, u.id, out.id, { expectedVersion: out.version, amount: 5 }), "VALIDATION", "transfer");
    await expectError(updateTransaction(db, u.id, t.feeTransactionId!, { expectedVersion: 1, amount: 5 }), "VALIDATION", "transfer");
    await expectError(deleteTransaction(db, u.id, t.feeTransactionId!), "VALIDATION", "transfer");
  });

  it("TC-092 transfer dari wallet diarsip ditolak", async () => {
    await setWalletArchived(db, u.id, bca.id, true);
    await expectError(transfer(1000), "VALIDATION", "diarsipkan");
  });

  it("klik ganda transfer = 1 transfer", async () => {
    const key = crypto.randomUUID();
    const [a, b] = await Promise.all([transfer(1000, { idempotencyKey: key }), transfer(1000, { idempotencyKey: key })]);
    expect(a.id).toBe(b.id);
    const c = await transfer(1000, { idempotencyKey: key });
    expect(c.id).toBe(a.id);
    expect(await getWalletBalance(db, u.id, jago.id)).toBe(1000);
  });

  it("nominal transfer dan biaya divalidasi", async () => {
    await expectError(transfer("0"), "VALIDATION");
    await expectError(transfer("-100"), "VALIDATION");
    await expectError(transfer(1000, { fee: "-5" }), "VALIDATION");
    await expectError(transfer(1000, { fee: "abc" }), "VALIDATION");
  });

  it("TC-090 rekonsiliasi transfer", async () => {
    await transfer(1000);
    const t = await transfer(2000, { fee: 500 });
    await deleteTransfer(db, u.id, t.id);
    expect((await reconcile(db)).problems).toEqual([]);
  });
});
