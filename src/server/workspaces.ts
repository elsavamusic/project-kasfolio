/**
 * Workspace = "buku" keuangan. Setiap user otomatis punya 1 workspace Pribadi
 * beserta kategori default dan aturan kata kunci default (AC-01).
 */
import { and, eq, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { categories, categoryRules, workspaceMembers, workspaces, type REPORT_GROUPS } from "@/db/schema";
import { assertWorkspace } from "./access";
import { audit } from "./audit";
import { invalid, isUniqueViolation, notFound } from "./errors";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

type DefaultCategory = {
  name: string;
  kind: "income" | "expense";
  color: string;
  icon: string;
  systemKey?: string;
  keywords?: string[];
  reportGroup?: (typeof REPORT_GROUPS)[number];
};

export const PERSONAL_DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: "Makanan", kind: "expense", color: "#F97316", icon: "utensils" },
  { name: "Transportasi", kind: "expense", color: "#0EA5E9", icon: "car",
    keywords: ["grab", "gojek", "ojol", "bensin", "pertamina", "tol", "parkir"] },
  { name: "Belanja", kind: "expense", color: "#A855F7", icon: "shopping-bag",
    keywords: ["indomaret", "alfamart", "superindo"] },
  { name: "Tagihan", kind: "expense", color: "#EAB308", icon: "receipt",
    keywords: ["pln", "listrik", "pdam", "indihome", "pulsa", "token listrik"] },
  { name: "Kesehatan", kind: "expense", color: "#EF4444", icon: "heart" },
  { name: "Pendidikan", kind: "expense", color: "#6366F1", icon: "book" },
  { name: "Hiburan", kind: "expense", color: "#EC4899", icon: "film" },
  { name: "Rumah Tangga", kind: "expense", color: "#14B8A6", icon: "home" },
  { name: "Biaya Admin", kind: "expense", color: "#64748B", icon: "bank", systemKey: "admin_fee",
    keywords: ["biaya adm", "admin fee", "biaya transfer"] },
  { name: "Pajak", kind: "expense", color: "#78716C", icon: "landmark", keywords: ["pajak", "pph", "ppn"] },
  { name: "Lainnya", kind: "expense", color: "#94A3B8", icon: "dots" },
  { name: "Belum dikategorikan", kind: "expense", color: "#CBD5E1", icon: "help", systemKey: "uncategorized_expense" },
  { name: "Gaji", kind: "income", color: "#16A34A", icon: "briefcase", keywords: ["gaji", "payroll"] },
  { name: "Bonus", kind: "income", color: "#22C55E", icon: "gift" },
  { name: "Hasil Investasi", kind: "income", color: "#059669", icon: "trending-up" },
  { name: "Pemasukan Lain", kind: "income", color: "#84CC16", icon: "plus" },
  { name: "Belum dikategorikan", kind: "income", color: "#CBD5E1", icon: "help", systemKey: "uncategorized_income" },
];

/** Kategori default workspace Usaha, masing-masing dengan kelompok laporan laba rugi (F.6). */
export const BUSINESS_DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: "Penjualan", kind: "income", reportGroup: "revenue", color: "#16A34A", icon: "store" },
  { name: "Jasa", kind: "income", reportGroup: "revenue", color: "#22C55E", icon: "briefcase" },
  { name: "Penerimaan Piutang", kind: "income", reportGroup: "revenue", color: "#059669", icon: "hand-coins" },
  { name: "Bunga Bank", kind: "income", reportGroup: "other_income", color: "#84CC16", icon: "landmark", keywords: ["bunga", "jasa giro"] },
  { name: "Pendapatan Lain", kind: "income", reportGroup: "other_income", color: "#65A30D", icon: "plus" },
  { name: "Belum dikategorikan", kind: "income", reportGroup: "other_income", color: "#CBD5E1", icon: "help", systemKey: "uncategorized_income" },
  { name: "Bahan Baku", kind: "expense", reportGroup: "cogs", color: "#F97316", icon: "package" },
  { name: "Kemasan", kind: "expense", reportGroup: "cogs", color: "#FB923C", icon: "box" },
  { name: "Gaji Karyawan", kind: "expense", reportGroup: "opex", color: "#6366F1", icon: "users", keywords: ["gaji", "payroll"] },
  { name: "Sewa", kind: "expense", reportGroup: "opex", color: "#A855F7", icon: "home", keywords: ["sewa"] },
  { name: "Listrik & Air", kind: "expense", reportGroup: "opex", color: "#EAB308", icon: "zap", keywords: ["pln", "listrik", "pdam"] },
  { name: "Internet & Pulsa", kind: "expense", reportGroup: "opex", color: "#0EA5E9", icon: "wifi", keywords: ["indihome", "pulsa", "paket data"] },
  { name: "Marketing", kind: "expense", reportGroup: "opex", color: "#EC4899", icon: "megaphone", keywords: ["iklan", "ads"] },
  { name: "Pengiriman", kind: "expense", reportGroup: "opex", color: "#14B8A6", icon: "truck", keywords: ["jne", "j&t", "sicepat", "ongkir"] },
  { name: "Peralatan", kind: "expense", reportGroup: "opex", color: "#78716C", icon: "wrench" },
  { name: "Biaya Admin", kind: "expense", reportGroup: "opex", color: "#64748B", icon: "bank", systemKey: "admin_fee",
    keywords: ["biaya adm", "admin fee", "biaya transfer"] },
  { name: "Pajak", kind: "expense", reportGroup: "tax", color: "#57534E", icon: "landmark", keywords: ["pajak", "pph", "ppn"] },
  { name: "Beban Lain", kind: "expense", reportGroup: "other_expense", color: "#94A3B8", icon: "dots" },
  { name: "Belum dikategorikan", kind: "expense", reportGroup: "other_expense", color: "#CBD5E1", icon: "help", systemKey: "uncategorized_expense" },
];

async function seedCategories(tx: Tx, workspaceId: string, list: DefaultCategory[]) {
  for (const c of list) {
    const [cat] = await tx
      .insert(categories)
      .values({
        workspaceId,
        name: c.name,
        kind: c.kind,
        reportGroup: c.reportGroup ?? "personal",
        color: c.color,
        icon: c.icon,
        isDefault: true,
        systemKey: c.systemKey ?? null,
      })
      .returning({ id: categories.id });
    for (const kw of c.keywords ?? []) {
      await tx.insert(categoryRules).values({
        workspaceId,
        keyword: kw,
        matchType: "contains",
        directionFilter: c.kind,
        categoryId: cat.id,
        priority: 100,
        source: "default",
      });
    }
  }
}

/** Buat workspace Pribadi jika belum ada. Aman dipanggil berkali-kali. */
export async function ensurePersonalWorkspace(db: DB, userId: string): Promise<string> {
  const existing = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(and(eq(workspaces.ownerId, userId), eq(workspaces.type, "personal")));
  if (existing[0]) return existing[0].id;

  try {
    return await db.transaction(async (tx) => {
      const [ws] = await tx
        .insert(workspaces)
        .values({ name: "Pribadi", type: "personal", ownerId: userId })
        .returning({ id: workspaces.id });
      await tx.insert(workspaceMembers).values({ workspaceId: ws.id, userId, role: "owner", status: "active" });

      await seedCategories(tx, ws.id, PERSONAL_DEFAULT_CATEGORIES);
      return ws.id;
    });
  } catch (err) {
    // Dua permintaan bersamaan: yang kalah cukup memakai workspace yang sudah dibuat.
    if (isUniqueViolation(err)) {
      const again = await db
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(and(eq(workspaces.ownerId, userId), eq(workspaces.type, "personal")));
      if (again[0]) return again[0].id;
    }
    throw err;
  }
}

export async function getSystemCategoryId(
  db: Pick<DB, "select">,
  workspaceId: string,
  systemKey: "admin_fee" | "uncategorized_income" | "uncategorized_expense",
): Promise<string | null> {
  const [c] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.workspaceId, workspaceId), eq(categories.systemKey, systemKey)));
  return c?.id ?? null;
}

/* ------------------------------ Workspace Usaha ------------------------------ */

function cleanWorkspaceName(raw: unknown): string {
  if (typeof raw !== "string") throw invalid("Nama usaha wajib diisi.", "name");
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) throw invalid("Nama usaha wajib diisi.", "name");
  if (name.length > 50) throw invalid("Nama usaha maksimal 50 karakter.", "name");
  return name;
}

async function assertBusinessNameFree(db: Pick<DB, "select">, ownerId: string, name: string, exceptId?: string) {
  const rows = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(and(eq(workspaces.ownerId, ownerId), sql`lower(${workspaces.name}) = lower(${name})`));
  if (rows.some((r) => r.id !== exceptId)) throw invalid("Kamu sudah punya workspace dengan nama ini.", "name");
}

/** Workspace Usaha baru: user jadi Owner, kategori usaha default disalin (Fase 2). */
export async function createBusinessWorkspace(db: DB, userId: string, input: { name: unknown }) {
  const name = cleanWorkspaceName(input.name);
  await assertBusinessNameFree(db, userId, name);
  return db.transaction(async (tx) => {
    const [ws] = await tx.insert(workspaces).values({ name, type: "business", ownerId: userId }).returning();
    await tx.insert(workspaceMembers).values({ workspaceId: ws.id, userId, role: "owner", status: "active" });
    await seedCategories(tx, ws.id, BUSINESS_DEFAULT_CATEGORIES);
    await audit(tx, { workspaceId: ws.id, userId, action: "create", entityType: "workspace", entityId: ws.id, after: ws });
    return ws;
  });
}

export async function renameWorkspace(db: DB, userId: string, workspaceId: string, input: { name: unknown }) {
  await assertWorkspace(db, userId, workspaceId, "manage");
  const [before] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!before) throw notFound("Workspace");
  const name = cleanWorkspaceName(input.name);
  await assertBusinessNameFree(db, before.ownerId, name, workspaceId);
  return db.transaction(async (tx) => {
    const [after] = await tx.update(workspaces).set({ name }).where(eq(workspaces.id, workspaceId)).returning();
    await audit(tx, { workspaceId, userId, action: "update", entityType: "workspace", entityId: workspaceId, before, after });
    return after;
  });
}

/** Ambil workspace (beserta peran user) hanya jika user anggotanya. */
export async function getWorkspaceFor(db: DB, userId: string, workspaceId: string) {
  const role = await assertWorkspace(db, userId, workspaceId, "read");
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!ws) throw notFound("Workspace");
  return { ...ws, role };
}
