/**
 * Impor CSV (Blueprint 2.4): pratinjau → konfirmasi → simpan atomik → bisa dibatalkan.
 */
import { and, desc, eq, gte, inArray, isNull, like, lt, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { categories, categoryRules, importBatches, transactions } from "@/db/schema";
import { normalizeReference, notesWithReference, referenceFromNotes, type BankId } from "@/lib/bank-source";
import { parseCsv } from "@/lib/csv";
import { localDateTimeToUtc, toLocalDateString, zonedToUtc } from "@/lib/dates";
import {
  guessMapping,
  mappingProblems,
  matchRule,
  normalizeDescription,
  parseImportDate,
  parseRows,
  type ColumnMapping,
  type Rule,
} from "@/lib/import-parse";
import { MAX_AMOUNT } from "@/lib/money";
import { assertWorkspace, getWalletFor, isUuid, workspaceIdsFor } from "./access";
import { audit } from "./audit";
import { AppError, invalid, isUniqueViolation, notFound } from "./errors";
import { getUserTimezone } from "./wallets";

export const MAX_IMPORT_ROWS = 5000;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const ONE_YEAR_MS = 366 * 24 * 60 * 60 * 1000;

export type RowStatus = "ready" | "review" | "duplicate" | "error";

export type PreviewRow = {
  line: number;
  date: string | null;
  description: string;
  amount: number | null;
  type: "income" | "expense" | null;
  categoryId: string | null;
  notes: string | null;
  reference: string | null;
  balance: number | null;
  /** Pembaca mutasi ragu: jangan ikut dicentang massal. */
  doubtful: boolean;
  tags: string[];
  status: RowStatus;
  reasons: string[];
  include: boolean;
};

export type PreviewResult = {
  header: string[];
  mapping: ColumnMapping;
  problems: string[];
  rows: PreviewRow[];
  walletId: string;
  workspaceId: string;
};

type CatRow = typeof categories.$inferSelect;

async function loadWorkspaceCategories(db: DB, workspaceId: string) {
  return db.select().from(categories).where(and(eq(categories.workspaceId, workspaceId), isNull(categories.archivedAt)));
}

async function loadRules(db: DB, workspaceId: string): Promise<Rule[]> {
  const rows = await db.select().from(categoryRules).where(eq(categoryRules.workspaceId, workspaceId));
  return rows.map((r) => ({
    keyword: r.keyword, matchType: r.matchType, directionFilter: r.directionFilter,
    categoryId: r.categoryId, priority: r.priority, source: r.source,
  }));
}

export async function previewImport(
  db: DB,
  userId: string,
  input: { walletId: string; text: string; mapping?: ColumnMapping; bank?: BankId },
): Promise<PreviewResult> {
  const wallet = await getWalletFor(db, userId, input.walletId, "write");
  if (wallet.archivedAt) throw invalid(`Wallet "${wallet.name}" sudah diarsipkan.`);
  if (Buffer.byteLength(input.text, "utf8") > MAX_IMPORT_BYTES) throw invalid("File terlalu besar (maksimal 5 MB).");
  const table = parseCsv(input.text);
  if (table.length < 2) throw invalid("File tidak berisi data. Pastikan ada baris judul dan minimal 1 baris transaksi.");
  if (table.length - 1 > MAX_IMPORT_ROWS) throw invalid(`File berisi ${table.length - 1} baris. Maksimal ${MAX_IMPORT_ROWS} baris per impor, pecah file-nya dulu.`);

  const header = table[0];
  const mapping = input.mapping ?? guessMapping(header);
  const problems = mappingProblems(mapping);
  if (problems.length) return { header, mapping, problems, rows: [], walletId: wallet.id, workspaceId: wallet.workspaceId };

  const parsed = parseRows(table, mapping, true);
  const cats = await loadWorkspaceCategories(db, wallet.workspaceId);
  const rules = await loadRules(db, wallet.workspaceId);
  const tz = await getUserTimezone(db, userId);
  const uncategorized = {
    income: cats.find((c) => c.systemKey === "uncategorized_income")?.id ?? null,
    expense: cats.find((c) => c.systemKey === "uncategorized_expense")?.id ?? null,
  };

  // Transaksi yang sudah ada di wallet ini, untuk deteksi duplikat.
  const dates = parsed.map((p) => p.date).filter((d): d is string => !!d).sort();
  /** Kunci tanggal+nominal+arah+deskripsi → nomor referensinya ("" bila tidak punya). */
  const existingKeys = new Map<string, Set<string>>();
  const existingRefs = new Set<string>();
  /** tanggal|nominal|arah → deskripsi transaksi yang sudah ada. */
  const existingAmounts = new Map<string, string>();
  if (dates.length) {
    const [y1, m1, d1] = dates[0].split("-").map(Number);
    const [y2, m2, d2] = dates[dates.length - 1].split("-").map(Number);
    const start = zonedToUtc(y1, m1, d1, 0, 0, tz);
    const end = new Date(zonedToUtc(y2, m2, d2, 0, 0, tz).getTime() + 24 * 3600 * 1000);
    const existing = await db
      .select({ occurredAt: transactions.occurredAt, amount: transactions.amount, direction: transactions.direction, description: transactions.description, notes: transactions.notes })
      .from(transactions)
      .where(and(eq(transactions.walletId, wallet.id), isNull(transactions.deletedAt), gte(transactions.occurredAt, start), lt(transactions.occurredAt, end)));
    for (const e of existing) {
      const day = toLocalDateString(e.occurredAt, tz);
      const key = dupKey(day, e.amount, e.direction, e.description ?? "");
      existingKeys.set(key, (existingKeys.get(key) ?? new Set()).add(referenceFromNotes(e.notes)));
      existingAmounts.set(`${day}|${e.amount}|${e.direction}`, e.description ?? "tanpa deskripsi");
    }
  }
  if (parsed.some((p) => p.reference)) {
    const withRef = await db
      .select({ notes: transactions.notes })
      .from(transactions)
      .where(and(eq(transactions.walletId, wallet.id), isNull(transactions.deletedAt), like(transactions.notes, "%Ref: %")));
    for (const e of withRef) existingRefs.add(referenceFromNotes(e.notes));
  }
  const seenInFile = new Set<string>();

  const rows: PreviewRow[] = parsed.map((p) => {
    const reasons = [...p.errors];
    let type = p.type;
    let categoryId: string | null = null;
    let needsReview = false;

    if (reasons.length === 0) {
      // 1) Kolom kategori di file.
      if (p.categoryName) {
        const found = findCategory(cats, p.categoryName, p.subcategoryName, type);
        if (found) {
          categoryId = found.id;
          type = type ?? found.kind;
        } else {
          needsReview = true;
          reasons.push(`Kategori "${p.categoryName}" tidak ada di workspace ini. Pilih kategori yang ada atau buat dulu.`);
        }
      }
      // 2–3) Aturan kata kunci (milik user dulu, lalu bawaan).
      if (!categoryId) {
        const rule = matchRule(p.description, type, rules);
        const cat = rule ? cats.find((c) => c.id === rule.categoryId) : undefined;
        if (cat && (!type || cat.kind === type)) {
          categoryId = cat.id;
          type = type ?? cat.kind;
        }
      }
      if (!type) {
        reasons.push("Jenis belum jelas. Pilih pemasukan atau pengeluaran.");
      } else if (!categoryId) {
        // 4) Tidak ada yang cocok → Belum dikategorikan, perlu dicek (AC-88).
        categoryId = uncategorized[type];
        needsReview = true;
        if (!p.categoryName) reasons.push("Kategori belum dikenali.");
      }
    }

    let status: RowStatus = "ready";
    if (reasons.length && (!type || p.errors.length)) status = "error";
    else if (needsReview || p.doubt) status = "review";
    if (p.doubt) reasons.unshift(p.doubt);

    if (status !== "error" && p.date && p.amount !== null && type) {
      const direction = type === "income" ? 1 : -1;
      const key = dupKey(p.date, p.amount, direction, p.description);
      const ref = normalizeReference(p.reference);
      const sameKey = existingKeys.get(key);
      const similar = input.bank === "seabank" ? existingAmounts.get(`${p.date}|${p.amount}|${direction}`) : undefined;
      // Nomor referensi adalah identitas utama. Kombinasi tanggal, nominal, arah, dan deskripsi
      // dipakai bila salah satu sisi tidak punya nomor referensi.
      if (ref && existingRefs.has(ref)) {
        status = "duplicate";
        reasons.push("Duplikat: nomor referensi ini sudah tercatat di wallet ini.");
      } else if (ref && seenInFile.has(ref)) {
        status = "duplicate";
        reasons.push("Duplikat: nomor referensi yang sama muncul lebih dulu di file.");
      } else if (sameKey && (!ref || sameKey.has(""))) {
        status = "duplicate";
        reasons.push("Kemungkinan duplikat: transaksi yang sama sudah ada di wallet ini.");
      } else if (!ref && seenInFile.has(key)) {
        status = "duplicate";
        reasons.push("Kemungkinan duplikat: baris yang sama muncul lebih dulu di file.");
      } else if (!ref && similar !== undefined) {
        status = "duplicate";
        reasons.push(`Mungkin sudah tercatat: ada "${similar}" dengan tanggal dan nominal yang sama.`);
      }
      seenInFile.add(ref || key);
    }
    return {
      line: p.line, date: p.date, description: p.description, amount: p.amount, type, categoryId,
      notes: notesWithReference(p.notes, p.reference), reference: p.reference, balance: p.balance, doubtful: !!p.doubt,
      tags: p.tags, status, reasons,
      include: (status === "ready" || status === "review") && !p.doubt,
    };
  });

  return { header, mapping, problems: [], rows, walletId: wallet.id, workspaceId: wallet.workspaceId };
}

function dupKey(date: string, amount: number, direction: number, description: string) {
  return `${date}|${amount}|${direction}|${normalizeDescription(description)}`;
}

function findCategory(cats: CatRow[], name: string, sub: string | null, type: "income" | "expense" | null) {
  const n = name.trim().toLowerCase();
  const candidates = cats.filter((c) => c.name.toLowerCase() === n && (!type || c.kind === type));
  // Kalau jenis belum jelas dan namanya ada di pemasukan dan pengeluaran, jangan menebak.
  if (candidates.length !== 1 && !(candidates.length > 1 && type)) return null;
  const parentFirst = candidates.find((c) => !c.parentId) ?? candidates[0];
  if (sub) {
    const s = sub.trim().toLowerCase();
    const child = cats.find((c) => c.parentId === parentFirst.id && c.name.toLowerCase() === s);
    if (child) return child;
  }
  return parentFirst;
}

/**
 * Cari transaksi yang tampaknya sama dengan bukti satuan yang akan disimpan.
 * "reference" = nomor referensi sama (pasti dobel); "similar" = tanggal, nominal, dan arah sama.
 */
export async function findReceiptDuplicate(
  db: DB,
  userId: string,
  input: { walletId: string; date: string; amount: number; type: "income" | "expense"; reference?: string; idempotencyKey?: string },
): Promise<{ kind: "reference" | "similar"; description: string } | null> {
  const wallet = await getWalletFor(db, userId, input.walletId, "write");
  // Klik ganda pada form yang sama ditangani createTransaction, bukan dianggap bukti dobel.
  const key = input.idempotencyKey?.trim().slice(0, 100);
  const active = and(
    eq(transactions.walletId, wallet.id),
    isNull(transactions.deletedAt),
    key ? sql`${transactions.idempotencyKey} is distinct from ${key}` : undefined,
  );
  const ref = normalizeReference(input.reference);
  if (ref) {
    const rows = await db
      .select({ notes: transactions.notes, description: transactions.description })
      .from(transactions)
      .where(and(active, like(transactions.notes, "%Ref: %")));
    const hit = rows.find((r) => referenceFromNotes(r.notes) === ref);
    if (hit) return { kind: "reference", description: hit.description ?? "tanpa deskripsi" };
  }
  const date = parseImportDate(input.date);
  if (!date) return null;
  const tz = await getUserTimezone(db, userId);
  const [y, m, d] = date.split("-").map(Number);
  const start = zonedToUtc(y, m, d, 0, 0, tz);
  const rows = await db
    .select({ notes: transactions.notes, description: transactions.description })
    .from(transactions)
    .where(and(
      active,
      eq(transactions.amount, input.amount),
      eq(transactions.direction, input.type === "income" ? 1 : -1),
      gte(transactions.occurredAt, start),
      lt(transactions.occurredAt, new Date(start.getTime() + 24 * 3600 * 1000)),
    ));
  // Dua nomor referensi yang berbeda berarti dua transaksi berbeda.
  const hit = rows.find((r) => !ref || !referenceFromNotes(r.notes));
  return hit ? { kind: "similar", description: hit.description ?? "tanpa deskripsi" } : null;
}

/* --------------------------------- Simpan --------------------------------- */

export type CommitRow = {
  line?: number;
  date: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  categoryId: string;
  notes?: string | null;
};

export async function commitImport(
  db: DB,
  userId: string,
  input: {
    walletId: string;
    fileName: string;
    rows: CommitRow[];
    learnRules?: Array<{ keyword: string; categoryId: string }>;
    idempotencyKey?: string;
  },
  hooks: { afterRow?: (i: number) => void | Promise<void> } = {},
) {
  const wallet = await getWalletFor(db, userId, input.walletId, "write");
  const key = typeof input.idempotencyKey === "string" && input.idempotencyKey.trim() ? input.idempotencyKey.trim().slice(0, 100) : null;
  const findExisting = async () => {
    if (!key) return null;
    const [b] = await db.select().from(importBatches).where(and(eq(importBatches.createdBy, userId), eq(importBatches.idempotencyKey, key)));
    return b ?? null;
  };
  const existing = await findExisting();
  if (existing) return existing; // Klik ganda: impor yang sama tidak disimpan dua kali.
  if (wallet.archivedAt) throw invalid(`Wallet "${wallet.name}" sudah diarsipkan.`);
  if (!Array.isArray(input.rows) || input.rows.length === 0) throw invalid("Tidak ada baris yang dipilih untuk diimpor.");
  if (input.rows.length > MAX_IMPORT_ROWS) throw invalid(`Maksimal ${MAX_IMPORT_ROWS} baris per impor.`);
  const tz = await getUserTimezone(db, userId);
  const cats = new Map((await loadWorkspaceCategories(db, wallet.workspaceId)).map((c) => [c.id, c]));
  const now = Date.now();

  // Validasi ulang SEMUA baris di server. Data dari browser tidak dipercaya begitu saja.
  const errors: string[] = [];
  const values = input.rows.map((r, i) => {
    const label = `Baris ${r.line ?? i + 1}`;
    const date = typeof r.date === "string" ? parseImportDate(r.date) : null;
    const at = date ? localDateTimeToUtc(date, "12:00", tz) : null;
    if (!at) errors.push(`${label}: tanggal tidak valid.`);
    else if (at.getTime() - now > ONE_YEAR_MS) errors.push(`${label}: tanggal lebih dari 1 tahun ke depan.`);
    if (!Number.isInteger(r.amount) || r.amount <= 0 || r.amount > MAX_AMOUNT) errors.push(`${label}: nominal tidak valid.`);
    if (r.type !== "income" && r.type !== "expense") errors.push(`${label}: jenis belum dipilih.`);
    const cat = isUuid(r.categoryId) ? cats.get(r.categoryId) : undefined;
    if (!cat) errors.push(`${label}: kategori tidak ditemukan di workspace wallet ini.`);
    else if (cat.kind !== r.type) errors.push(`${label}: kategori tidak cocok dengan jenis transaksi.`);
    const description = typeof r.description === "string" ? r.description.trim().slice(0, 200) : "";
    if (!description) errors.push(`${label}: deskripsi kosong.`);
    return {
      workspaceId: wallet.workspaceId,
      walletId: wallet.id,
      categoryId: r.categoryId,
      type: r.type,
      amount: r.amount,
      direction: r.type === "income" ? 1 : -1,
      occurredAt: at ?? new Date(0),
      status: (at && at.getTime() > now ? "pending" : "cleared") as "pending" | "cleared",
      description,
      notes: typeof r.notes === "string" && r.notes.trim() ? r.notes.trim().slice(0, 1000) : null,
      createdBy: userId,
    };
  });
  if (errors.length) {
    throw new AppError("VALIDATION", `Ada ${errors.length} masalah, tidak ada yang disimpan. ${errors.slice(0, 5).join(" ")}`);
  }

  const totalIncome = values.filter((v) => v.direction === 1).reduce((s, v) => s + v.amount, 0);
  const totalExpense = values.filter((v) => v.direction === -1).reduce((s, v) => s + v.amount, 0);
  const fileName = (input.fileName || "impor.csv").slice(0, 200);

  // Satu transaksi database: berhasil semua atau batal semua (AC-84).
  try {
    return await saveBatch();
  } catch (err) {
    if (key && isUniqueViolation(err)) {
      const again = await findExisting();
      if (again) return again;
    }
    throw err;
  }

  function saveBatch() {
  return db.transaction(async (tx) => {
    const [batch] = await tx
      .insert(importBatches)
      .values({
        workspaceId: wallet.workspaceId, walletId: wallet.id, fileName, rowCount: values.length,
        totalIncome, totalExpense, status: "committed", createdBy: userId, idempotencyKey: key,
      })
      .returning();
    const CHUNK = 500;
    for (let i = 0; i < values.length; i += CHUNK) {
      const chunk = values.slice(i, i + CHUNK).map((v) => ({ ...v, importBatchId: batch.id }));
      await tx.insert(transactions).values(chunk);
      await hooks.afterRow?.(i + chunk.length);
    }
    // Belajar dari koreksi: "Selalu kategorikan X sebagai Y" (AC-87).
    for (const lr of input.learnRules ?? []) {
      const keyword = (lr.keyword ?? "").trim().toLowerCase().slice(0, 100);
      const cat = cats.get(lr.categoryId);
      if (!keyword || !cat) continue;
      const [exists] = await tx
        .select({ id: categoryRules.id })
        .from(categoryRules)
        .where(and(eq(categoryRules.workspaceId, wallet.workspaceId), sql`lower(${categoryRules.keyword}) = ${keyword}`, eq(categoryRules.source, "learned")));
      if (exists) {
        await tx.update(categoryRules).set({ categoryId: cat.id, directionFilter: cat.kind }).where(eq(categoryRules.id, exists.id));
      } else {
        await tx.insert(categoryRules).values({
          workspaceId: wallet.workspaceId, keyword, matchType: "contains", directionFilter: cat.kind,
          categoryId: cat.id, priority: 10, source: "learned",
        });
      }
    }
    await audit(tx, {
      workspaceId: wallet.workspaceId, userId, action: "create", entityType: "import_batch", entityId: batch.id,
      after: { ...batch },
    });
    return batch;
  });
  }
}

/** Batalkan impor: semua transaksi batch pindah ke Sampah, saldo kembali (AC-83). */
export async function revertImport(db: DB, userId: string, batchId: string) {
  const batch = await getBatchFor(db, userId, batchId);
  await assertWorkspace(db, userId, batch.workspaceId, "write");
  if (batch.status === "reverted") throw invalid("Impor ini sudah dibatalkan sebelumnya.");
  return db.transaction(async (tx) => {
    const now = new Date();
    const affected = await tx
      .update(transactions)
      .set({ deletedAt: now, updatedAt: now, version: sql`${transactions.version} + 1` })
      .where(and(eq(transactions.importBatchId, batchId), isNull(transactions.deletedAt)))
      .returning({ id: transactions.id });
    const [after] = await tx
      .update(importBatches)
      .set({ status: "reverted", revertedAt: now })
      .where(eq(importBatches.id, batchId))
      .returning();
    await audit(tx, {
      workspaceId: batch.workspaceId, userId, action: "revert", entityType: "import_batch", entityId: batchId,
      before: batch, after: { ...after, deletedTransactionIds: affected.map((a) => a.id) },
    });
    return after;
  });
}

async function getBatchFor(db: DB, userId: string, batchId: string) {
  if (!isUuid(batchId)) throw notFound("Impor");
  const ids = await workspaceIdsFor(db, userId);
  if (ids.length === 0) throw notFound("Impor");
  const [b] = await db.select().from(importBatches).where(and(eq(importBatches.id, batchId), inArray(importBatches.workspaceId, ids)));
  if (!b) throw notFound("Impor");
  return b;
}

export async function listImportBatches(db: DB, userId: string) {
  const ids = await workspaceIdsFor(db, userId);
  if (ids.length === 0) return [];
  return db.select().from(importBatches).where(inArray(importBatches.workspaceId, ids)).orderBy(desc(importBatches.createdAt)).limit(100);
}

/** Template resmi (CSV) untuk diunduh. */
export const IMPORT_TEMPLATE_CSV =
  "tanggal,deskripsi,nominal,jenis,kategori,subkategori,catatan,tag\n" +
  "2026-11-01,Gaji November,8000000,pemasukan,Gaji,,,\n" +
  "02/11/2026,Makan siang warteg,25000,pengeluaran,Makanan,,Rapat dengan klien,kantor\n" +
  "2026-11-03,GRAB* A-1234,32000,pengeluaran,,,,\n";
