import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, isNull, and } from "drizzle-orm";
import type { DB } from "@/db/client";
import { categoryRules, transactions } from "@/db/schema";
import { commitImport, previewImport, revertImport, MAX_IMPORT_ROWS, type PreviewRow } from "@/server/imports";
import { createTransaction } from "@/server/transactions";
import { createWallet, getWalletBalance, setWalletArchived } from "@/server/wallets";
import { createCategory } from "@/server/categories";
import { reconcile } from "@/server/reconcile";
import { createTestUser, expectError, setupTestDb } from "./helpers";

let db: DB;
let close: () => Promise<void>;
let u: Awaited<ReturnType<typeof createTestUser>>;
let w: { id: string };

beforeAll(async () => ({ db, close } = await setupTestDb()));
afterAll(async () => close());
beforeEach(async () => {
  u = await createTestUser(db);
  w = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "BCA", walletType: "bank", openingBalance: 1_000_000, openingDate: "2026-01-01" });
});

const preview = (text: string, walletId = w.id) => previewImport(db, u.id, { walletId, text });
const toCommit = (rows: PreviewRow[]) =>
  rows.filter((r) => r.include).map((r) => ({ line: r.line, date: r.date!, description: r.description, amount: r.amount!, type: r.type!, categoryId: r.categoryId!, notes: r.notes }));
const commit = (rows: PreviewRow[], extra: Record<string, unknown> = {}) =>
  commitImport(db, u.id, { walletId: w.id, fileName: "mutasi.csv", rows: toCommit(rows), ...extra });

function makeCsv(n: number) {
  const lines = ["tanggal,deskripsi,nominal,jenis,kategori"];
  for (let i = 1; i <= n; i++) {
    const day = String((i % 28) + 1).padStart(2, "0");
    lines.push(`2026-10-${day},Transaksi ke-${i},${1000 + i},${i % 4 === 0 ? "pemasukan" : "pengeluaran"},${i % 4 === 0 ? "Gaji" : "Makanan"}`);
  }
  return lines.join("\n");
}

describe("Impor CSV (bagian 8)", () => {
  it("TC-160/161 100 baris valid → 100 transaksi satu batch, saldo benar", async () => {
    const p = await preview(makeCsv(100));
    expect(p.problems).toEqual([]);
    expect(p.rows.every((r) => r.status === "ready")).toBe(true);
    const batch = await commit(p.rows);
    const rows = await db.select().from(transactions).where(eq(transactions.importBatchId, batch.id));
    expect(rows).toHaveLength(100);
    const net = p.rows.reduce((s, r) => s + (r.type === "income" ? r.amount! : -r.amount!), 0);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(1_000_000 + net);
    expect(batch.totalIncome - batch.totalExpense).toBe(net);
  });

  it("TC-162 baris error diberi alasan, sisanya tetap bisa diimpor", async () => {
    const p = await preview("tanggal,deskripsi,nominal,jenis\n2026-02-31,A,1000,pengeluaran\n2026-11-01,B,0,pengeluaran\n2026-11-01,C,abc,pengeluaran\n2026-11-02,D,5000,pengeluaran");
    const errs = p.rows.filter((r) => r.status === "error");
    expect(errs).toHaveLength(3);
    expect(errs.every((r) => r.reasons.length > 0 && !r.include)).toBe(true);
    const batch = await commit(p.rows);
    expect(batch.rowCount).toBe(1);
  });

  it("TC-163/164/165 duplikat (dengan data lama dan di dalam file)", async () => {
    await createTransaction(db, u.id, { walletId: w.id, type: "expense", amount: 32_000, categoryId: u.cat("Transportasi"), date: "2026-11-02", time: "08:00", description: "GRAB* A-1234" });
    const p = await preview("tanggal,deskripsi,nominal,jenis\n02/11/2026,grab a 1234,32000,pengeluaran\n2026-11-03,Kopi,20000,pengeluaran\n2026-11-03,KOPI,20000,pengeluaran");
    expect(p.rows.map((r) => r.status)).toEqual(["duplicate", "review", "duplicate"]);
    expect(p.rows.filter((r) => r.include)).toHaveLength(1);
    p.rows[2].include = true; // user centang "tetap impor"
    const batch = await commit(p.rows);
    expect(batch.rowCount).toBe(2);
  });

  it("TC-166/167 batalkan impor → saldo kembali, tidak bisa dibatalkan dua kali", async () => {
    const before = await getWalletBalance(db, u.id, w.id);
    const batch = await commit((await preview(makeCsv(20))).rows);
    expect(await getWalletBalance(db, u.id, w.id)).not.toBe(before);
    await revertImport(db, u.id, batch.id);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(before);
    const active = await db.select().from(transactions).where(and(eq(transactions.importBatchId, batch.id), isNull(transactions.deletedAt)));
    expect(active).toHaveLength(0);
    await expectError(revertImport(db, u.id, batch.id), "VALIDATION", "sudah dibatalkan");
  });

  it("TC-168 error di tengah penyimpanan → tidak ada yang tersimpan", async () => {
    const before = (await db.select().from(transactions)).length;
    const p = await preview(makeCsv(1200));
    await expect(
      commitImport(db, u.id, { walletId: w.id, fileName: "x.csv", rows: toCommit(p.rows) }, {
        afterRow: (i) => { if (i >= 1000) throw new Error("server mati (simulasi)"); },
      }),
    ).rejects.toThrow("server mati");
    expect((await db.select().from(transactions)).length).toBe(before);
  });

  it("TC-168b satu baris tidak valid di data kiriman → seluruh impor ditolak", async () => {
    const p = await preview(makeCsv(5));
    const rows = toCommit(p.rows);
    rows[3].amount = -5;
    await expectError(commitImport(db, u.id, { walletId: w.id, fileName: "x", rows }), "VALIDATION", "tidak ada yang disimpan");
    const rows2 = toCommit(p.rows);
    rows2[1].categoryId = u.cat("Gaji", "income");
    rows2[1].type = "expense";
    await expectError(commitImport(db, u.id, { walletId: w.id, fileName: "x", rows: rows2 }), "VALIDATION", "tidak cocok");
  });

  it("TC-169 aturan bawaan grab → Transportasi, status Siap", async () => {
    const p = await preview("tanggal,deskripsi,nominal,jenis\n2026-11-02,GRAB* A-12345,32000,pengeluaran");
    expect(p.rows[0]).toMatchObject({ status: "ready", categoryId: u.cat("Transportasi"), type: "expense" });
  });

  it("TC-169b aturan bisa menebak jenis bila kolom jenis kosong", async () => {
    const p = await preview("tanggal,deskripsi,nominal\n2026-11-05,GAJI NOV,8000000");
    expect(p.rows[0]).toMatchObject({ status: "ready", type: "income", categoryId: u.cat("Gaji", "income") });
  });

  it("TC-170 mutasi Debit/Kredit", async () => {
    const p = await preview("Tgl;Keterangan;Debit;Kredit;Saldo\n01/11/2026;INDOMARET;50.000;;1.000.000\n02/11/2026;TRANSFER MASUK;;2.000.000;3.000.000");
    expect(p.rows.map((r) => [r.type, r.amount])).toEqual([["expense", 50000], ["income", 2000000]]);
    expect(p.rows[0].categoryId).toBe(u.cat("Belanja"));
  });

  it("TC-173 belajar dari koreksi", async () => {
    const p = await preview("tanggal,deskripsi,nominal,jenis\n2026-11-03,KOPI KENANGAN,28000,pengeluaran");
    expect(p.rows[0].status).toBe("review");
    p.rows[0].categoryId = u.cat("Makanan");
    await commit(p.rows, { learnRules: [{ keyword: "kopi kenangan", categoryId: u.cat("Makanan") }] });
    const rules = await db.select().from(categoryRules).where(and(eq(categoryRules.workspaceId, u.workspaceId), eq(categoryRules.source, "learned")));
    expect(rules.map((r) => r.keyword)).toEqual(["kopi kenangan"]);
    const p2 = await preview("tanggal,deskripsi,nominal,jenis\n2026-12-03,Kopi Kenangan Senopati,30000,pengeluaran");
    expect(p2.rows[0]).toMatchObject({ status: "ready", categoryId: u.cat("Makanan") });
  });

  it("TC-174 tanpa kategori cocok → Perlu dicek + Belum dikategorikan, tetap bisa diimpor", async () => {
    const p = await preview("tanggal,deskripsi,nominal,jenis\n2026-11-03,XYZ misterius,1000,pengeluaran");
    const uncat = (await db.query.categories.findFirst({ where: (c, { and, eq }) => and(eq(c.workspaceId, u.workspaceId), eq(c.systemKey, "uncategorized_expense")) }))!;
    expect(p.rows[0]).toMatchObject({ status: "review", categoryId: uncat.id, include: true });
    expect((await commit(p.rows)).rowCount).toBe(1);
  });

  it("TC-175 kategori di file dari workspace lain tidak dipakai; kategori subkategori dikenali", async () => {
    await createCategory(db, u.id, { workspaceId: u.workspaceId, name: "Kopi", kind: "expense", parentId: u.cat("Makanan") });
    const p = await preview("tanggal,deskripsi,nominal,jenis,kategori,subkategori\n2026-11-03,a,1000,pengeluaran,makanan,kopi\n2026-11-03,b,1000,pengeluaran,Tidak Ada,");
    const kopi = (await db.query.categories.findFirst({ where: (c, { eq }) => eq(c.name, "Kopi") }))!;
    expect(p.rows[0].categoryId).toBe(kopi.id);
    expect(p.rows[1].status).toBe("review");
    expect(p.rows[1].reasons.join(" ")).toMatch(/tidak ada/i);
  });

  it("TC-176/177/178/179/180/187 format campuran", async () => {
    const csv = "﻿tanggal;deskripsi;nominal;jenis\r\n01/11/2026;\"Makan; minum\";Rp 1.250.000,00;pengeluaran\r\n2026-11-01;Gaji;8000000;pemasukan\r\n31/02/2026;Salah;1000;pengeluaran\r\n";
    const p = await preview(csv);
    expect(p.rows[0]).toMatchObject({ date: "2026-11-01", description: "Makan; minum", amount: 1_250_000 });
    expect(p.rows[1]).toMatchObject({ date: "2026-11-01", type: "income" });
    expect(p.rows[2].status).toBe("error");
  });

  it("TC-181 file kosong / hanya judul", async () => {
    await expectError(preview(""), "VALIDATION", "tidak berisi data");
    await expectError(preview("tanggal,deskripsi,nominal\n"), "VALIDATION", "tidak berisi data");
  });

  it("TC-182 terlalu banyak baris", async () => {
    await expectError(preview(makeCsv(MAX_IMPORT_ROWS + 1)), "VALIDATION", "Maksimal");
    await expectError(preview("a,b\n" + "x".repeat(5 * 1024 * 1024 + 10)), "VALIDATION", "5 MB");
  }, 60000);

  it("TC-183/184 kolom tidak dikenali → minta pemetaan; pemetaan manual berhasil", async () => {
    const csv = "Waktu Trx,Uraian Panjang,Rupiah\n2026-11-01,Beli bensin,50000";
    const p = await preview(csv);
    // "Waktu Trx" tidak dikenali → ada masalah pemetaan, belum ada baris.
    expect(p.problems.length).toBeGreaterThan(0);
    expect(p.rows).toHaveLength(0);
    const p2 = await previewImport(db, u.id, { walletId: w.id, text: csv, mapping: { 0: "date", 1: "description", 2: "amount" } });
    expect(p2.problems).toEqual([]);
    expect(p2.rows[0]).toMatchObject({ amount: 50000, categoryId: u.cat("Transportasi"), type: "expense" });
  });

  it("TC-185 impor ke wallet diarsip ditolak", async () => {
    await setWalletArchived(db, u.id, w.id, true);
    await expectError(preview(makeCsv(1)), "VALIDATION", "diarsipkan");
  });

  it("TC-186 isi seperti formula disimpan sebagai teks", async () => {
    const p = await preview('tanggal,deskripsi,nominal,jenis\n2026-11-01,"=HYPERLINK(""http://x"")",1000,pengeluaran');
    const batch = await commit(p.rows);
    const [row] = await db.select().from(transactions).where(eq(transactions.importBatchId, batch.id));
    expect(row.description).toBe('=HYPERLINK("http://x")');
  });

  it("klik ganda Simpan semua (kunci sama) = tetap 1 impor", async () => {
    const before = await getWalletBalance(db, u.id, w.id);
    const p = await preview(makeCsv(10));
    const key = crypto.randomUUID();
    const [a, b] = await Promise.all([commit(p.rows, { idempotencyKey: key }), commit(p.rows, { idempotencyKey: key })]);
    expect(a.id).toBe(b.id);
    const c = await commit(p.rows, { idempotencyKey: key });
    expect(c.id).toBe(a.id);
    const net = p.rows.reduce((s, r) => s + (r.type === "income" ? r.amount! : -r.amount!), 0);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(before + net);
  });

  it("rekonsiliasi bersih setelah impor", async () => {
    expect((await reconcile(db)).problems).toEqual([]);
  });
});
