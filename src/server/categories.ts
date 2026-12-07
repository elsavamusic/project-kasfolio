/**
 * Kategori custom + subkategori (maksimal 2 level).
 * Kategori yang sudah dipakai tidak bisa dihapus, hanya diarsipkan atau digabung (F.10).
 */
import { and, asc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { categories, categoryRules, transactions, workspaces, type REPORT_GROUPS } from "@/db/schema";
import { assertWorkspace, getCategoryFor, isUuid, workspaceIdsFor } from "./access";
import { audit } from "./audit";
import { AppError, invalid, isUniqueViolation } from "./errors";

type Kind = "income" | "expense";

function cleanName(raw: unknown): string {
  if (typeof raw !== "string") throw invalid("Nama kategori wajib diisi.", "name");
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) throw invalid("Nama kategori wajib diisi.", "name");
  if (name.length > 50) throw invalid("Nama kategori maksimal 50 karakter.", "name");
  return name;
}

async function assertNameFree(db: DB, workspaceId: string, kind: Kind, parentId: string | null, name: string, exceptId?: string) {
  const conds = [
    eq(categories.workspaceId, workspaceId),
    eq(categories.kind, kind),
    parentId ? eq(categories.parentId, parentId) : isNull(categories.parentId),
    sql`lower(${categories.name}) = lower(${name})`,
  ];
  if (exceptId) conds.push(ne(categories.id, exceptId));
  const [d] = await db.select({ id: categories.id }).from(categories).where(and(...conds));
  if (d) throw invalid("Nama kategori sudah ada di level yang sama.", "name");
}

export type ReportGroup = (typeof REPORT_GROUPS)[number];
const GROUPS_FOR: Record<Kind, ReportGroup[]> = {
  income: ["revenue", "other_income"],
  expense: ["cogs", "opex", "tax", "other_expense"],
};

/**
 * Kelompok laporan laba rugi (F.6). Workspace Pribadi selalu "personal".
 * Workspace Usaha: default pemasukan = Omzet, pengeluaran = Biaya operasional.
 */
async function resolveReportGroup(db: Pick<DB, "select">, workspaceId: string, kind: Kind, raw: unknown): Promise<ReportGroup> {
  const [ws] = await db.select({ type: workspaces.type }).from(workspaces).where(eq(workspaces.id, workspaceId));
  if (ws?.type !== "business") return "personal";
  if (raw === undefined || raw === null || raw === "") return kind === "income" ? "revenue" : "opex";
  if (!GROUPS_FOR[kind].includes(raw as ReportGroup)) {
    throw invalid(
      kind === "income" ? "Kategori pemasukan hanya bisa masuk kelompok Omzet atau Pendapatan lain." : "Kelompok laporan ini tidak cocok untuk kategori pengeluaran.",
      "reportGroup",
    );
  }
  return raw as ReportGroup;
}

export type CategoryInput = {
  workspaceId: string;
  name: string;
  kind: Kind;
  parentId?: string | null;
  color?: string;
  icon?: string;
  reportGroup?: string | null;
};

export async function createCategory(db: DB, userId: string, input: CategoryInput) {
  await assertWorkspace(db, userId, input.workspaceId, "manage");
  if (input.kind !== "income" && input.kind !== "expense") throw invalid("Jenis kategori tidak valid.", "kind");
  const name = cleanName(input.name);
  let parentId: string | null = null;
  let reportGroup = await resolveReportGroup(db, input.workspaceId, input.kind, input.reportGroup);
  if (input.parentId) {
    const parent = await getCategoryFor(db, userId, input.parentId);
    if (parent.workspaceId !== input.workspaceId) throw invalid("Kategori induk harus dari workspace yang sama.", "parentId");
    if (parent.parentId) throw invalid("Subkategori tidak bisa punya subkategori lagi (maksimal 2 level).", "parentId");
    if (parent.kind !== input.kind) throw invalid("Jenis subkategori harus sama dengan kategori induknya.", "kind");
    if (parent.archivedAt) throw invalid("Kategori induk sudah diarsipkan.", "parentId");
    parentId = parent.id;
    reportGroup = parent.reportGroup; // Subkategori ikut kelompok induknya.
  }
  await assertNameFree(db, input.workspaceId, input.kind, parentId, name);
  try {
    return await db.transaction(async (tx) => {
      const [c] = await tx
        .insert(categories)
        .values({
          workspaceId: input.workspaceId, name, kind: input.kind, parentId, reportGroup,
          color: input.color ?? "#64748B", icon: input.icon ?? "tag",
        })
        .returning();
      await audit(tx, { workspaceId: c.workspaceId, userId, action: "create", entityType: "category", entityId: c.id, after: c });
      return c;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw invalid("Nama kategori sudah ada di level yang sama.", "name");
    throw err;
  }
}

export async function isCategoryUsed(db: Pick<DB, "select">, categoryId: string): Promise<boolean> {
  const [r] = await db
    .select({ n: sql<string>`count(*)` })
    .from(transactions)
    .where(eq(transactions.categoryId, categoryId));
  return Number(r.n) > 0;
}

export async function updateCategory(
  db: DB,
  userId: string,
  categoryId: string,
  input: { name?: string; kind?: Kind; color?: string; icon?: string; reportGroup?: string | null },
) {
  const before = await getCategoryFor(db, userId, categoryId, "manage");
  const name = input.name !== undefined ? cleanName(input.name) : before.name;
  const kind = input.kind ?? before.kind;
  if (kind !== before.kind) {
    if (await isCategoryUsed(db, categoryId)) {
      throw invalid("Jenis kategori yang sudah dipakai transaksi tidak bisa diubah.", "kind");
    }
    if (before.systemKey) throw invalid("Jenis kategori sistem tidak bisa diubah.", "kind");
    const [child] = await db.select({ id: categories.id }).from(categories).where(eq(categories.parentId, categoryId));
    if (child) throw invalid("Kategori ini punya subkategori, jenisnya tidak bisa diubah.", "kind");
    if (before.parentId) throw invalid("Jenis subkategori mengikuti induknya.", "kind");
  }
  if (name.toLowerCase() !== before.name.toLowerCase() || kind !== before.kind) {
    await assertNameFree(db, before.workspaceId, kind, before.parentId, name, categoryId);
  }
  let reportGroup = before.reportGroup;
  if (before.reportGroup !== "personal") {
    const wanted = input.reportGroup || (kind !== before.kind ? undefined : before.reportGroup);
    if (before.parentId && input.reportGroup && input.reportGroup !== before.reportGroup) {
      throw invalid("Kelompok laporan subkategori mengikuti induknya.", "reportGroup");
    }
    reportGroup = await resolveReportGroup(db, before.workspaceId, kind, wanted);
  }
  return db.transaction(async (tx) => {
    const [after] = await tx
      .update(categories)
      .set({ name, kind, reportGroup, color: input.color ?? before.color, icon: input.icon ?? before.icon, updatedAt: new Date() })
      .where(eq(categories.id, categoryId))
      .returning();
    if (reportGroup !== before.reportGroup) {
      await tx.update(categories).set({ reportGroup, updatedAt: new Date() }).where(eq(categories.parentId, categoryId));
    }
    await audit(tx, { workspaceId: before.workspaceId, userId, action: "update", entityType: "category", entityId: categoryId, before, after });
    return after;
  });
}

/** Arsip kategori induk → subkategori ikut diarsip (G2-24). */
export async function setCategoryArchived(db: DB, userId: string, categoryId: string, archived: boolean) {
  const before = await getCategoryFor(db, userId, categoryId, "manage");
  if (archived && before.systemKey) throw invalid("Kategori sistem tidak bisa diarsipkan.");
  if (!archived && before.parentId) {
    const parent = await getCategoryFor(db, userId, before.parentId);
    if (parent.archivedAt) throw invalid("Pulihkan kategori induknya dulu.");
  }
  return db.transaction(async (tx) => {
    const stamp = archived ? new Date() : null;
    const ids = [categoryId];
    if (!before.parentId) {
      const kids = await tx.select({ id: categories.id }).from(categories).where(eq(categories.parentId, categoryId));
      ids.push(...kids.map((k) => k.id));
    }
    await tx.update(categories).set({ archivedAt: stamp, updatedAt: new Date() }).where(inArray(categories.id, ids));
    await audit(tx, {
      workspaceId: before.workspaceId, userId, action: archived ? "archive" : "unarchive",
      entityType: "category", entityId: categoryId, before, after: { archivedIds: ids },
    });
  });
}

export async function deleteCategory(db: DB, userId: string, categoryId: string) {
  const before = await getCategoryFor(db, userId, categoryId, "manage");
  if (before.systemKey) throw invalid("Kategori sistem tidak bisa dihapus.");
  if (await isCategoryUsed(db, categoryId)) {
    throw new AppError("CONFLICT", "Kategori ini sudah dipakai transaksi. Pilih Arsipkan atau Gabungkan ke kategori lain.");
  }
  const [child] = await db.select({ id: categories.id }).from(categories).where(eq(categories.parentId, categoryId));
  if (child) throw new AppError("CONFLICT", "Hapus atau pindahkan subkategorinya dulu.");
  await db.transaction(async (tx) => {
    await tx.delete(categoryRules).where(eq(categoryRules.categoryId, categoryId));
    await tx.delete(categories).where(eq(categories.id, categoryId));
    await audit(tx, { workspaceId: before.workspaceId, userId, action: "delete", entityType: "category", entityId: categoryId, before });
  });
}

/** Gabung A ke B: semua transaksi A pindah ke B, lalu A diarsipkan (AC-42). */
export async function mergeCategory(db: DB, userId: string, sourceId: string, targetId: string) {
  if (sourceId === targetId) throw invalid("Tidak bisa menggabungkan kategori ke dirinya sendiri.");
  const source = await getCategoryFor(db, userId, sourceId, "manage");
  const target = await getCategoryFor(db, userId, targetId, "manage");
  if (source.workspaceId !== target.workspaceId) throw invalid("Kategori harus dari workspace yang sama.");
  if (source.kind !== target.kind) throw invalid("Kategori pemasukan tidak bisa digabung dengan pengeluaran.");
  if (target.archivedAt) throw invalid("Kategori tujuan sudah diarsipkan.");
  if (source.systemKey) throw invalid("Kategori sistem tidak bisa digabung.");
  if (target.parentId === source.id) throw invalid("Tidak bisa menggabungkan kategori ke subkategorinya sendiri.");
  return db.transaction(async (tx) => {
    const moved = await tx
      .update(transactions)
      .set({ categoryId: targetId, updatedAt: new Date(), version: sql`${transactions.version} + 1` })
      .where(eq(transactions.categoryId, sourceId))
      .returning({ id: transactions.id });
    // Subkategori milik A dipindah menjadi subkategori B (jika B kategori utama), selain itu ikut digabung ke B.
    const kids = await tx.select().from(categories).where(eq(categories.parentId, sourceId));
    for (const k of kids) {
      if (!target.parentId) {
        await tx.update(categories).set({ parentId: targetId, updatedAt: new Date() }).where(eq(categories.id, k.id)).catch(async () => {
          throw invalid(`Subkategori "${k.name}" sudah ada di kategori tujuan. Gabungkan subkategori itu dulu.`);
        });
      } else {
        await tx.update(transactions).set({ categoryId: targetId, updatedAt: new Date() }).where(eq(transactions.categoryId, k.id));
        await tx.update(categories).set({ archivedAt: new Date() }).where(eq(categories.id, k.id));
      }
    }
    await tx.update(categoryRules).set({ categoryId: targetId }).where(eq(categoryRules.categoryId, sourceId));
    await tx.update(categories).set({ archivedAt: new Date(), updatedAt: new Date() }).where(eq(categories.id, sourceId));
    await audit(tx, {
      workspaceId: source.workspaceId, userId, action: "merge", entityType: "category", entityId: sourceId,
      before: source, after: { mergedInto: targetId, movedTransactionIds: moved.map((m) => m.id) },
    });
    return { moved: moved.length };
  });
}

export type CategoryNode = typeof categories.$inferSelect & { children: (typeof categories.$inferSelect)[] };

/** Kategori dalam bentuk pohon (induk → anak). */
export async function listCategories(
  db: DB,
  userId: string,
  opts: { workspaceId?: string; kind?: Kind; includeArchived?: boolean } = {},
): Promise<CategoryNode[]> {
  let ids = await workspaceIdsFor(db, userId);
  if (opts.workspaceId) ids = ids.filter((i) => i === opts.workspaceId);
  if (ids.length === 0) return [];
  const conds = [inArray(categories.workspaceId, ids)];
  if (opts.kind) conds.push(eq(categories.kind, opts.kind));
  if (!opts.includeArchived) conds.push(isNull(categories.archivedAt));
  const rows = await db.select().from(categories).where(and(...conds)).orderBy(asc(categories.name));
  const parents = rows.filter((r) => !r.parentId);
  return parents
    .map((p) => ({ ...p, children: rows.filter((r) => r.parentId === p.id) }))
    .sort((a, b) => Number(!!a.systemKey?.startsWith("uncat")) - Number(!!b.systemKey?.startsWith("uncat")));
}

/** Kategori yang boleh dipilih untuk wallet tertentu (AC-43, AC-89). */
export async function categoriesForWallet(db: DB, userId: string, workspaceId: string, kind?: Kind) {
  return listCategories(db, userId, { workspaceId, kind });
}

export async function listRules(db: DB, userId: string, workspaceId: string) {
  await assertWorkspace(db, userId, workspaceId);
  return db
    .select({
      id: categoryRules.id, keyword: categoryRules.keyword, matchType: categoryRules.matchType,
      directionFilter: categoryRules.directionFilter, categoryId: categoryRules.categoryId,
      source: categoryRules.source, priority: categoryRules.priority, categoryName: categories.name,
    })
    .from(categoryRules)
    .innerJoin(categories, eq(categories.id, categoryRules.categoryId))
    .where(eq(categoryRules.workspaceId, workspaceId))
    .orderBy(asc(categoryRules.keyword));
}

export async function deleteRule(db: DB, userId: string, ruleId: string) {
  if (!isUuid(ruleId)) throw invalid("Aturan tidak ditemukan.");
  const ids = await workspaceIdsFor(db, userId);
  const [r] = await db.select().from(categoryRules).where(and(eq(categoryRules.id, ruleId), inArray(categoryRules.workspaceId, ids.length ? ids : ["00000000-0000-0000-0000-000000000000"])));
  if (!r) throw invalid("Aturan tidak ditemukan.");
  await assertWorkspace(db, userId, r.workspaceId, "manage");
  await db.delete(categoryRules).where(eq(categoryRules.id, ruleId));
}

export { or };
