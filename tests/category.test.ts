import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { DB } from "@/db/client";
import { auditLogs, categories } from "@/db/schema";
import {
  createCategory, deleteCategory, listCategories, mergeCategory, setCategoryArchived, updateCategory,
} from "@/server/categories";
import { createTransaction, deleteTransaction, listTransactions } from "@/server/transactions";
import { createWallet } from "@/server/wallets";
import { getDashboard } from "@/server/dashboard";
import { createTestUser, daysAgo, expectError, setupTestDb, today } from "./helpers";

let db: DB;
let close: () => Promise<void>;
let u: Awaited<ReturnType<typeof createTestUser>>;
let w: { id: string };

beforeAll(async () => ({ db, close } = await setupTestDb()));
afterAll(async () => close());
beforeEach(async () => {
  u = await createTestUser(db);
  w = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "Cash", walletType: "cash", openingBalance: 1_000_000, openingDate: daysAgo(10) });
});

const newCat = (name: string, extra: Record<string, unknown> = {}) =>
  createCategory(db, u.id, { workspaceId: u.workspaceId, name, kind: "expense", ...extra });
const spend = (categoryId: string, amount: number) =>
  createTransaction(db, u.id, { walletId: w.id, type: "expense", amount, categoryId, date: today(), time: "00:01" });

describe("Kategori (bagian 5)", () => {
  it("TC-100 kategori default tersedia", async () => {
    const tree = await listCategories(db, u.id);
    const names = tree.map((c) => `${c.kind}:${c.name}`);
    for (const n of ["expense:Makanan", "expense:Biaya Admin", "expense:Belum dikategorikan", "income:Gaji", "income:Belum dikategorikan"]) {
      expect(names).toContain(n);
    }
  });

  it("TC-101 subkategori dijumlahkan ke induk", async () => {
    const kopi = await newCat("Kopi", { parentId: u.cat("Makanan") });
    await spend(kopi.id, 30_000);
    await spend(u.cat("Makanan"), 20_000);
    const tree = await listCategories(db, u.id, { kind: "expense" });
    expect(tree.find((c) => c.name === "Makanan")!.children.map((c) => c.name)).toEqual(["Kopi"]);
    const d = await getDashboard(db, u.id);
    expect(d.topCategories.find((c) => c.name === "Makanan")!.total).toBe(50_000);
    expect(d.topCategories.find((c) => c.name === "Kopi")).toBeUndefined();
    // Filter kategori induk ikut menampilkan transaksi subkategori.
    expect((await listTransactions(db, u.id, { categoryId: u.cat("Makanan") })).count).toBe(2);
  });

  it("TC-102/103/104 aturan subkategori dan nama", async () => {
    const kopi = await newCat("Kopi", { parentId: u.cat("Makanan") });
    await expectError(newCat("Espresso", { parentId: kopi.id }), "VALIDATION", "2 level");
    await expectError(createCategory(db, u.id, { workspaceId: u.workspaceId, name: "Bonus Kopi", kind: "income", parentId: u.cat("Makanan") }), "VALIDATION", "sama");
    await expectError(newCat("makanan"), "VALIDATION", "sudah ada");
    await expectError(newCat("KOPI", { parentId: u.cat("Makanan") }), "VALIDATION", "sudah ada");
    await newCat("Kopi"); // level berbeda boleh
    await createCategory(db, u.id, { workspaceId: u.workspaceId, name: "Makanan", kind: "income" }); // jenis berbeda boleh
    await expectError(newCat(""), "VALIDATION");
    await expectError(newCat("x".repeat(51)), "VALIDATION");
  });

  it("TC-105/106 hapus kategori", async () => {
    const used = await newCat("Dipakai");
    const t = await spend(used.id, 1_000);
    await deleteTransaction(db, u.id, t.id); // di Sampah tetap dihitung dipakai
    await expectError(deleteCategory(db, u.id, used.id), "CONFLICT", "Arsipkan");
    const unused = await newCat("Kosong");
    await deleteCategory(db, u.id, unused.id);
    expect((await listCategories(db, u.id, { includeArchived: true })).map((c) => c.id)).not.toContain(unused.id);
    await expectError(deleteCategory(db, u.id, u.cat("Biaya Admin")), "VALIDATION", "sistem");
  });

  it("TC-107/108 gabung kategori", async () => {
    const a = await newCat("Jajan");
    const b = await newCat("Camilan");
    await spend(a.id, 10_000);
    await spend(a.id, 5_000);
    await spend(b.id, 1_000);
    const before = await getDashboard(db, u.id);
    const res = await mergeCategory(db, u.id, a.id, b.id);
    expect(res.moved).toBe(2);
    expect((await listTransactions(db, u.id, { categoryId: b.id })).count).toBe(3);
    const after = await getDashboard(db, u.id);
    expect(after.expense).toBe(before.expense);
    const log = await db.select().from(auditLogs).where(eq(auditLogs.entityId, a.id));
    expect(log.map((l) => l.action)).toContain("merge");
    await expectError(mergeCategory(db, u.id, b.id, b.id), "VALIDATION", "dirinya");
    await expectError(mergeCategory(db, u.id, b.id, u.cat("Gaji", "income")), "VALIDATION", "pemasukan");
  });

  it("TC-109 ubah jenis kategori yang dipakai ditolak", async () => {
    const c = await newCat("Ojek");
    await spend(c.id, 1_000);
    await expectError(updateCategory(db, u.id, c.id, { kind: "income" }), "VALIDATION", "tidak bisa diubah");
    const free = await newCat("Bebas");
    expect((await updateCategory(db, u.id, free.id, { kind: "income" })).kind).toBe("income");
  });

  it("TC-110 arsip induk → anak ikut, transaksi baru ditolak", async () => {
    const p = await newCat("Hobi");
    const k = await newCat("Mancing", { parentId: p.id });
    await setCategoryArchived(db, u.id, p.id, true);
    const [kk] = await db.select().from(categories).where(eq(categories.id, k.id));
    expect(kk.archivedAt).not.toBeNull();
    await expectError(spend(k.id, 1000), "VALIDATION", "diarsipkan");
    await expectError(setCategoryArchived(db, u.id, k.id, false), "VALIDATION", "induk");
  });

  it("TC-111 ubah warna tampil di transaksi terkait", async () => {
    const c = await newCat("Warna");
    await spend(c.id, 1_000);
    await updateCategory(db, u.id, c.id, { color: "#000000", icon: "star" });
    const r = await listTransactions(db, u.id, { categoryId: c.id });
    expect(r.items[0]).toMatchObject({ categoryColor: "#000000", categoryIcon: "star" });
  });

  it("TC-112 daftar kategori per jenis", async () => {
    const inc = await listCategories(db, u.id, { workspaceId: u.workspaceId, kind: "income" });
    expect(inc.every((c) => c.kind === "income")).toBe(true);
    expect(inc.length).toBeGreaterThan(0);
  });
});
