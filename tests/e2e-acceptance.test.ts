import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DB } from "@/db/client";
import * as schema from "@/db/schema";
import { listCategories } from "@/server/categories";
import { getDashboard } from "@/server/dashboard";
import { reconcile } from "@/server/reconcile";
import { createTransaction, deleteTransaction, listTransactions, updateTransaction } from "@/server/transactions";
import { createWallet, deleteWallet, listWallets } from "@/server/wallets";
import { ensurePersonalWorkspace } from "@/server/workspaces";
import { setupTestDb } from "./helpers";

let db: DB;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await setupTestDb());
});
afterAll(async () => close());

describe("QA Acceptance Suite — End-to-End Wallet, Transaksi & Dashboard Sync", () => {
  it("skenario 1–14: buat 2 wallet, catat pengeluaran & pemasukan, edit tanpa dobel potong, hapus aman, dan konsistensi Beranda + rekonsiliasi", async () => {
    const userId = "qa-user-e2e";
    await db.insert(schema.user).values({
      id: userId,
      name: "Desti QA",
      email: "desti-qa@local.kasfolio",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const wsId = await ensurePersonalWorkspace(db, userId);
    const cats = await listCategories(db, userId, { workspaceId: wsId });
    const expCat = cats.find((c) => c.kind === "expense")!;
    const incCat = cats.find((c) => c.kind === "income")!;

    // 1–2. Buat wallet BCA dengan saldo awal Rp3.825.575 → total saldo = Rp3.825.575
    const bca = await createWallet(db, userId, {
      workspaceId: wsId,
      name: "BCA",
      walletType: "bank",
      openingBalance: "3.825.575",
      openingDate: "2026-12-01",
      color: "#0A68F4",
      includeInTotal: true,
    });
    let dash = await getDashboard(db, userId, { year: 2026, month: 12 });
    expect(dash.totalBalance).toBe(3_825_575);

    // 3–4. Tambah wallet DANA dengan saldo awal Rp100.000 → total saldo = Rp3.925.575
    const dana = await createWallet(db, userId, {
      workspaceId: wsId,
      name: "DANA",
      walletType: "ewallet",
      openingBalance: "100.000",
      openingDate: "2026-12-01",
      color: "#0EA5E9",
      includeInTotal: true,
    });
    dash = await getDashboard(db, userId, { year: 2026, month: 12 });
    expect(dash.totalBalance).toBe(3_925_575);

    // 5–7. Catat pengeluaran Rp250.000 di BCA → BCA = Rp3.575.575, Total = Rp3.675.575
    const expTx = await createTransaction(db, userId, {
      walletId: bca.id,
      type: "expense",
      amount: "250.000",
      categoryId: expCat.id,
      date: "2026-12-05",
      time: "10:00",
      description: "Belanja mingguan",
      notes: "Dari Gaji Bulanan",
    });
    let wallets = await listWallets(db, userId);
    expect(wallets.find((w) => w.id === bca.id)?.balance).toBe(3_575_575);
    dash = await getDashboard(db, userId, { year: 2026, month: 12 });
    expect(dash.totalBalance).toBe(3_675_575);
    expect(dash.expense).toBe(250_000);

    // 8–9. Catat pemasukan Rp500.000 di DANA → DANA = Rp600.000, Total = Rp4.175.575
    await createTransaction(db, userId, {
      walletId: dana.id,
      type: "income",
      amount: "500.000",
      categoryId: incCat.id,
      date: "2026-12-06",
      time: "14:30",
      description: "Cashback & bonus",
    });
    wallets = await listWallets(db, userId);
    expect(wallets.find((w) => w.id === dana.id)?.balance).toBe(600_000);
    dash = await getDashboard(db, userId, { year: 2026, month: 12 });
    expect(dash.totalBalance).toBe(4_175_575);
    expect(dash.income).toBe(500_000);
    expect(dash.net).toBe(250_000);

    // 10–11. Edit transaksi pengeluaran BCA (Rp250.000 → Rp400.000) → tidak ada potong ganda!
    await updateTransaction(db, userId, expTx.id, {
      walletId: bca.id,
      amount: "400.000",
      categoryId: expCat.id,
      date: "2026-12-05",
      time: "10:00",
      description: "Belanja mingguan (update)",
      expectedVersion: expTx.version,
    });
    wallets = await listWallets(db, userId);
    expect(wallets.find((w) => w.id === bca.id)?.balance).toBe(3_425_575);
    dash = await getDashboard(db, userId, { year: 2026, month: 12 });
    expect(dash.totalBalance).toBe(4_025_575);
    expect(dash.expense).toBe(400_000);
    expect(dash.net).toBe(100_000);

    // Pastikan wallet yang punya transaksi tidak bisa dihapus paksa sembarangan (aman menjaga histori)
    await expect(deleteWallet(db, userId, bca.id)).rejects.toThrow();

    // 12–13. Hapus transaksi pengeluaran BCA → BCA kembali Rp3.825.575, Total = Rp4.425.575
    await deleteTransaction(db, userId, expTx.id);
    wallets = await listWallets(db, userId);
    expect(wallets.find((w) => w.id === bca.id)?.balance).toBe(3_825_575);
    dash = await getDashboard(db, userId, { year: 2026, month: 12 });
    expect(dash.totalBalance).toBe(4_425_575);
    expect(dash.expense).toBe(0);
    expect(dash.income).toBe(500_000);
    expect(dash.net).toBe(500_000);

    // 14. Konsistensi antara Dashboard, daftar Transaksi, dan rekonsiliasi ledger
    const txRes = await listTransactions(db, userId, { from: "2026-12-01", to: "2026-12-31" });
    expect(txRes.totalIn).toBe(dash.income);
    expect(txRes.totalOut).toBe(dash.expense);
    expect(txRes.count).toBe(1);

    const rec = await reconcile(db);
    expect(rec.ok).toBe(true);
  });
});
