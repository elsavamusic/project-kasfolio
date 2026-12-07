import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DB } from "@/db/client";
import {
  createCategory, deleteCategory, listCategories, mergeCategory, setCategoryArchived, updateCategory,
} from "@/server/categories";
import {
  createAdjustment, createTransaction, createTransfer, deleteTransaction, getTransactionDetail, listTransactions,
  listTrash, restoreTransaction, updateTransaction, updateTransfer, deleteTransfer, getTransferFor,
} from "@/server/transactions";
import { createWallet, deleteWallet, getWalletBalance, listWallets, setWalletArchived, updateWallet } from "@/server/wallets";
import { commitImport, previewImport, revertImport, listImportBatches } from "@/server/imports";
import { getDashboard } from "@/server/dashboard";
import { createTestUser, expectError, setupTestDb, today } from "./helpers";

let db: DB;
let close: () => Promise<void>;
let A: Awaited<ReturnType<typeof createTestUser>>;
let B: Awaited<ReturnType<typeof createTestUser>>;
let bWallet: { id: string };
let bWallet2: { id: string };
let bTx: { id: string; version: number };
let bTransfer: { id: string; version: number };
let bBatch: { id: string };
let aWallet: { id: string };

beforeAll(async () => {
  ({ db, close } = await setupTestDb());
  A = await createTestUser(db, "Andi");
  B = await createTestUser(db, "Bela");
  aWallet = await createWallet(db, A.id, { workspaceId: A.workspaceId, name: "Dompet A", walletType: "cash", openingBalance: 100_000, openingDate: today() });
  await createTransaction(db, A.id, { walletId: aWallet.id, type: "expense", amount: 1_000, categoryId: A.cat("Belanja"), date: today(), description: "Indomaret A" });
  bWallet = await createWallet(db, B.id, { workspaceId: B.workspaceId, name: "Rahasia B", walletType: "bank", openingBalance: 9_000_000, openingDate: today() });
  bWallet2 = await createWallet(db, B.id, { workspaceId: B.workspaceId, name: "Rahasia B2", walletType: "bank", openingDate: today() });
  bTx = await createTransaction(db, B.id, { walletId: bWallet.id, type: "expense", amount: 50_000, categoryId: B.cat("Belanja"), date: today(), description: "Indomaret B rahasia" });
  bTransfer = await createTransfer(db, B.id, { fromWalletId: bWallet.id, toWalletId: bWallet2.id, amount: 10_000, date: today() });
  const p = await previewImport(db, B.id, { walletId: bWallet.id, text: "tanggal,deskripsi,nominal,jenis\n2026-11-01,Impor B,1000,pengeluaran" });
  bBatch = await commitImport(db, B.id, { walletId: bWallet.id, fileName: "b.csv", rows: p.rows.map((r) => ({ ...r, date: r.date!, amount: r.amount!, type: r.type!, categoryId: r.categoryId! })) });
});
afterAll(async () => close());

describe("Isolasi data antar user (bagian 6)", () => {
  it("TC-120 A membuka transaksi B → tidak ditemukan", async () => {
    await expectError(getTransactionDetail(db, A.id, bTx.id), "NOT_FOUND");
    await expectError(getTransactionDetail(db, A.id, "bukan-uuid"), "NOT_FOUND");
  });

  it("TC-121 A membuka wallet B → tidak ditemukan", async () => {
    await expectError(getWalletBalance(db, A.id, bWallet.id), "NOT_FOUND");
  });

  it("TC-122 A edit/hapus/pulihkan transaksi B → ditolak, data B utuh", async () => {
    await expectError(updateTransaction(db, A.id, bTx.id, { expectedVersion: bTx.version, amount: 1 }), "NOT_FOUND");
    await expectError(deleteTransaction(db, A.id, bTx.id), "NOT_FOUND");
    await expectError(restoreTransaction(db, A.id, bTx.id), "NOT_FOUND");
    await expectError(updateTransfer(db, A.id, bTransfer.id, { expectedVersion: bTransfer.version, amount: 1 }), "NOT_FOUND");
    await expectError(deleteTransfer(db, A.id, bTransfer.id), "NOT_FOUND");
    await expectError(getTransferFor(db, A.id, bTransfer.id), "NOT_FOUND");
    expect(await getWalletBalance(db, B.id, bWallet.id)).toBe(9_000_000 - 50_000 - 10_000 - 1_000);
  });

  it("TC-123 A membuat transaksi/transfer/adjustment ke wallet B → ditolak", async () => {
    await expectError(createTransaction(db, A.id, { walletId: bWallet.id, type: "expense", amount: 1, categoryId: A.cat("Belanja"), date: today() }), "NOT_FOUND");
    await expectError(createTransfer(db, A.id, { fromWalletId: bWallet.id, toWalletId: aWallet.id, amount: 1, date: today() }), "NOT_FOUND");
    await expectError(createAdjustment(db, A.id, { walletId: bWallet.id, actualBalance: 0, reason: "x" }), "NOT_FOUND");
  });

  it("TC-124 A memakai kategori B → ditolak", async () => {
    await expectError(createTransaction(db, A.id, { walletId: aWallet.id, type: "expense", amount: 1, categoryId: B.cat("Belanja"), date: today() }), "VALIDATION", "tidak ditemukan");
    await expectError(createCategory(db, A.id, { workspaceId: A.workspaceId, name: "Sub", kind: "expense", parentId: B.cat("Belanja") }), "NOT_FOUND");
  });

  it("TC-125 A mengubah wallet/kategori B → tidak ditemukan", async () => {
    await expectError(updateWallet(db, A.id, bWallet.id, { name: "Dibajak" }), "NOT_FOUND");
    await expectError(setWalletArchived(db, A.id, bWallet.id, true), "NOT_FOUND");
    await expectError(deleteWallet(db, A.id, bWallet2.id), "NOT_FOUND");
    await expectError(updateCategory(db, A.id, B.cat("Belanja"), { name: "X" }), "NOT_FOUND");
    await expectError(setCategoryArchived(db, A.id, B.cat("Belanja"), true), "NOT_FOUND");
    await expectError(deleteCategory(db, A.id, B.cat("Hiburan")), "NOT_FOUND");
    await expectError(mergeCategory(db, A.id, B.cat("Hiburan"), A.cat("Belanja")), "NOT_FOUND");
    await expectError(createWallet(db, A.id, { workspaceId: B.workspaceId, name: "Masuk", walletType: "cash", openingDate: today() }), "NOT_FOUND");
    await expectError(createCategory(db, A.id, { workspaceId: B.workspaceId, name: "Masuk", kind: "expense" }), "NOT_FOUND");
  });

  it("TC-126 A membatalkan / mengimpor ke milik B → tidak ditemukan", async () => {
    await expectError(revertImport(db, A.id, bBatch.id), "NOT_FOUND");
    await expectError(previewImport(db, A.id, { walletId: bWallet.id, text: "tanggal,deskripsi,nominal\n2026-11-01,x,1" }), "NOT_FOUND");
    await expectError(commitImport(db, A.id, { walletId: bWallet.id, fileName: "x", rows: [] }), "NOT_FOUND");
    expect(await listImportBatches(db, A.id)).toHaveLength(0);
  });

  it("TC-127 daftar, pencarian, dashboard A hanya berisi data A", async () => {
    const list = await listTransactions(db, A.id, { q: "indomaret" });
    expect(list.items.map((x) => x.description)).toEqual(["Indomaret A"]);
    const all = await listTransactions(db, A.id);
    expect(all.items.every((x) => x.walletId === aWallet.id)).toBe(true);
    expect((await listWallets(db, A.id, { includeArchived: true })).map((w) => w.name)).toEqual(["Dompet A"]);
    const cats = await listCategories(db, A.id, { includeArchived: true });
    expect(cats.every((c) => c.workspaceId === A.workspaceId)).toBe(true);
    const d = await getDashboard(db, A.id);
    expect(d.totalBalance).toBe(99_000);
    expect(d.recent.every((r) => r.walletId === aWallet.id)).toBe(true);
    expect(await listTrash(db, A.id)).toHaveLength(0);
    // Filter dengan ID wallet B tidak membocorkan apa pun.
    expect((await listTransactions(db, A.id, { walletId: bWallet.id })).count).toBe(0);
    expect((await listWallets(db, A.id, { workspaceId: B.workspaceId }))).toHaveLength(0);
  });
});
