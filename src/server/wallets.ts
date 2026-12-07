/**
 * Wallet = tempat uang berada (BCA, Cash, GoPay, ...).
 * Saldo awal dicatat sebagai baris ledger jenis "opening" (Blueprint F.2),
 * jadi rumus saldo hanya satu: Σ(amount × direction).
 */
import { and, asc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { DB } from "@/db/client";
import { WALLET_TYPES, importBatches, transactions, transfers, user, wallets } from "@/db/schema";
import { localDateTimeToUtc, parseIsoDate, DEFAULT_TZ } from "@/lib/dates";
import { parseRupiah } from "@/lib/money";
import { assertWorkspace, getWalletFor, workspaceIdsFor } from "./access";
import { audit } from "./audit";
import { AppError, invalid, isUniqueViolation } from "./errors";

export const walletInput = z.object({
  workspaceId: z.string(),
  name: z.string(),
  walletType: z.enum(WALLET_TYPES),
  openingBalance: z.union([z.string(), z.number()]).optional(),
  openingDate: z.string(),
  includeInTotal: z.boolean().default(true),
  color: z.string().optional(),
  icon: z.string().optional(),
  notes: z.string().optional(),
});
export type WalletInput = z.input<typeof walletInput>;

export async function getUserTimezone(db: Pick<DB, "select">, userId: string): Promise<string> {
  const [u] = await db.select({ tz: user.timezone }).from(user).where(eq(user.id, userId));
  return u?.tz ?? DEFAULT_TZ;
}

function cleanName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name === "") throw invalid("Nama wallet wajib diisi.", "name");
  if (name.length > 50) throw invalid("Nama wallet maksimal 50 karakter.", "name");
  return name;
}

function parseOpening(raw: string | number | undefined): number {
  if (raw === undefined || raw === "") return 0;
  const r = parseRupiah(raw, { allowNegative: true, allowZero: true });
  if (!r.ok) throw invalid(r.error, "openingBalance");
  return r.value;
}

function parseOpeningDate(raw: string): string {
  if (!parseIsoDate(raw)) throw invalid("Tanggal saldo awal tidak valid.", "openingDate");
  return raw;
}

async function assertNameFree(db: Pick<DB, "select">, workspaceId: string, name: string, exceptId?: string) {
  const conds = [eq(wallets.workspaceId, workspaceId), sql`lower(${wallets.name}) = lower(${name})`];
  if (exceptId) conds.push(ne(wallets.id, exceptId));
  const [dupe] = await db.select({ id: wallets.id }).from(wallets).where(and(...conds));
  if (dupe) throw invalid("Nama wallet sudah dipakai di workspace ini.", "name");
}

export async function createWallet(db: DB, userId: string, input: WalletInput) {
  const data = walletInput.parse(input);
  await assertWorkspace(db, userId, data.workspaceId, "manage");
  const name = cleanName(data.name);
  const opening = parseOpening(data.openingBalance);
  const openingDate = parseOpeningDate(data.openingDate);
  const tz = await getUserTimezone(db, userId);
  await assertNameFree(db, data.workspaceId, name);

  try {
    return await db.transaction(async (tx) => {
      const [w] = await tx
        .insert(wallets)
        .values({
          workspaceId: data.workspaceId,
          name,
          walletType: data.walletType,
          openingBalance: opening,
          openingDate,
          includeInTotal: data.includeInTotal,
          color: data.color ?? "#2563EB",
          icon: data.icon ?? "wallet",
          notes: data.notes?.trim() || null,
        })
        .returning();
      if (opening !== 0) {
        await tx.insert(transactions).values({
          workspaceId: w.workspaceId,
          walletId: w.id,
          type: "opening",
          amount: Math.abs(opening),
          direction: opening > 0 ? 1 : -1,
          occurredAt: localDateTimeToUtc(openingDate, "00:00", tz)!,
          description: "Saldo awal",
          createdBy: userId,
        });
      }
      await audit(tx, { workspaceId: w.workspaceId, userId, action: "create", entityType: "wallet", entityId: w.id, after: w });
      return w;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw invalid("Nama wallet sudah dipakai di workspace ini.", "name");
    throw err;
  }
}

export const walletUpdateInput = z.object({
  name: z.string().optional(),
  walletType: z.enum(WALLET_TYPES).optional(),
  openingBalance: z.union([z.string(), z.number()]).optional(),
  openingDate: z.string().optional(),
  includeInTotal: z.boolean().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
  notes: z.string().optional(),
});

export async function updateWallet(db: DB, userId: string, walletId: string, input: z.input<typeof walletUpdateInput>) {
  const data = walletUpdateInput.parse(input);
  const before = await getWalletFor(db, userId, walletId, "manage");
  const name = data.name !== undefined ? cleanName(data.name) : before.name;
  const opening = data.openingBalance !== undefined ? parseOpening(data.openingBalance) : before.openingBalance;
  const openingDate = data.openingDate !== undefined ? parseOpeningDate(data.openingDate) : before.openingDate;
  if (name.toLowerCase() !== before.name.toLowerCase()) await assertNameFree(db, before.workspaceId, name, before.id);
  const tz = await getUserTimezone(db, userId);

  try {
    return await db.transaction(async (tx) => {
      const [after] = await tx
        .update(wallets)
        .set({
          name,
          walletType: data.walletType ?? before.walletType,
          openingBalance: opening,
          openingDate,
          includeInTotal: data.includeInTotal ?? before.includeInTotal,
          color: data.color ?? before.color,
          icon: data.icon ?? before.icon,
          notes: data.notes !== undefined ? data.notes.trim() || null : before.notes,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletId))
        .returning();

      // Saldo awal berubah → baris "opening" di ledger ikut diperbarui (G2-5).
      if (opening !== before.openingBalance || openingDate !== before.openingDate) {
        await tx.delete(transactions).where(and(eq(transactions.walletId, walletId), eq(transactions.type, "opening")));
        if (opening !== 0) {
          await tx.insert(transactions).values({
            workspaceId: before.workspaceId,
            walletId,
            type: "opening",
            amount: Math.abs(opening),
            direction: opening > 0 ? 1 : -1,
            occurredAt: localDateTimeToUtc(openingDate, "00:00", tz)!,
            description: "Saldo awal",
            createdBy: userId,
          });
        }
      }
      await audit(tx, { workspaceId: before.workspaceId, userId, action: "update", entityType: "wallet", entityId: walletId, before, after });
      return after;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw invalid("Nama wallet sudah dipakai di workspace ini.", "name");
    throw err;
  }
}

export async function setWalletArchived(db: DB, userId: string, walletId: string, archived: boolean) {
  const before = await getWalletFor(db, userId, walletId, "manage");
  return db.transaction(async (tx) => {
    const [after] = await tx
      .update(wallets)
      .set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
      .where(eq(wallets.id, walletId))
      .returning();
    await audit(tx, {
      workspaceId: before.workspaceId, userId, action: archived ? "archive" : "unarchive",
      entityType: "wallet", entityId: walletId, before, after,
    });
    return after;
  });
}

/** Jumlah transaksi selain saldo awal (termasuk yang di Sampah, supaya bisa dipulihkan). */
export async function countWalletActivity(db: Pick<DB, "select">, walletId: string): Promise<number> {
  const [r] = await db
    .select({ n: sql<string>`count(*)` })
    .from(transactions)
    .where(and(eq(transactions.walletId, walletId), ne(transactions.type, "opening")));
  return Number(r.n);
}

export type WalletDeleteEligibility = {
  canDelete: boolean;
  reason: "has_transactions" | "has_relations" | "has_balance" | null;
  activityCount: number;
  transferCount: number;
  importBatchCount: number;
  balance: number;
};

/**
 * Aturan Lifecycle DELETED:
 * Wallet hanya boleh dihapus permanen apabila:
 * 1. Belum pernah memiliki transaksi (termasuk yang di Sampah),
 * 2. Tidak memiliki relasi pada transfer atau riwayat impor,
 * 3. Tidak memiliki saldo (saldo aktual = Rp0 dan saldo awal = Rp0).
 */
export async function getWalletDeleteEligibility(
  db: Pick<DB, "select">,
  walletId: string,
  openingBalance?: number,
): Promise<WalletDeleteEligibility> {
  const [activityCount, transferRow, batchRow, balanceMap, walletRow] = await Promise.all([
    countWalletActivity(db, walletId),
    db
      .select({ n: sql<string>`count(*)` })
      .from(transfers)
      .where(or(eq(transfers.fromWalletId, walletId), eq(transfers.toWalletId, walletId))),
    db
      .select({ n: sql<string>`count(*)` })
      .from(importBatches)
      .where(eq(importBatches.walletId, walletId)),
    balancesFor(db, [walletId]),
    openingBalance === undefined
      ? db.select({ openingBalance: wallets.openingBalance }).from(wallets).where(eq(wallets.id, walletId))
      : Promise.resolve([{ openingBalance }]),
  ]);

  const transferCount = Number(transferRow[0]?.n ?? 0);
  const importBatchCount = Number(batchRow[0]?.n ?? 0);
  const balance = balanceMap.get(walletId) ?? 0;
  const openBal = walletRow[0]?.openingBalance ?? 0;

  if (activityCount > 0) {
    return { canDelete: false, reason: "has_transactions", activityCount, transferCount, importBatchCount, balance };
  }
  if (transferCount > 0 || importBatchCount > 0) {
    return { canDelete: false, reason: "has_relations", activityCount, transferCount, importBatchCount, balance };
  }
  if (balance !== 0 || openBal !== 0) {
    return { canDelete: false, reason: "has_balance", activityCount, transferCount, importBatchCount, balance };
  }
  return { canDelete: true, reason: null, activityCount, transferCount, importBatchCount, balance };
}

/** Wallet yang punya transaksi, relasi data, atau saldo ≠ Rp0 tidak boleh dihapus permanen (AC-12). */
export async function deleteWallet(db: DB, userId: string, walletId: string) {
  const before = await getWalletFor(db, userId, walletId, "manage");
  const check = await getWalletDeleteEligibility(db, walletId, before.openingBalance);
  if (!check.canDelete) {
    if (check.reason === "has_transactions") {
      throw new AppError("CONFLICT", "Wallet ini sudah punya transaksi, jadi tidak bisa dihapus. Arsipkan saja agar riwayat tetap terjaga.");
    }
    if (check.reason === "has_relations") {
      throw new AppError("CONFLICT", "Wallet ini masih terhubung dengan riwayat transfer atau impor data, jadi tidak bisa dihapus. Arsipkan saja.");
    }
    throw new AppError(
      "CONFLICT",
      "Wallet ini masih memiliki saldo. Pindahkan atau ubah saldonya ke Rp0 dulu, atau arsipkan wallet untuk mempertahankan saldo historis.",
    );
  }
  await db.transaction(async (tx) => {
    await tx.delete(transactions).where(and(eq(transactions.walletId, walletId), eq(transactions.type, "opening")));
    await tx.delete(wallets).where(eq(wallets.id, walletId));
    await audit(tx, { workspaceId: before.workspaceId, userId, action: "delete", entityType: "wallet", entityId: walletId, before });
  });
}

/** Saldo per wallet = Σ(amount × direction) transaksi aktif (tidak dihapus, tidak void). */
export async function balancesFor(db: Pick<DB, "select">, walletIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (walletIds.length === 0) return map;
  const rows = await db
    .select({
      walletId: transactions.walletId,
      balance: sql<string>`coalesce(sum(${transactions.amount} * ${transactions.direction}), 0)`,
    })
    .from(transactions)
    .where(
      and(inArray(transactions.walletId, walletIds), isNull(transactions.deletedAt), ne(transactions.status, "void")),
    )
    .groupBy(transactions.walletId);
  for (const id of walletIds) map.set(id, 0);
  for (const r of rows) map.set(r.walletId, Number(r.balance));
  return map;
}

export async function getWalletBalance(db: DB, userId: string, walletId: string): Promise<number> {
  await getWalletFor(db, userId, walletId);
  return (await balancesFor(db, [walletId])).get(walletId) ?? 0;
}

export type WalletWithBalance = typeof wallets.$inferSelect & {
  balance: number;
  workspaceName: string;
  negativeWarning: boolean;
  openingAfterFirstTx: boolean;
};

const WARN_NEGATIVE = new Set(["cash", "bank", "ewallet"]);

/** Semua wallet user beserta saldo. `includeArchived` untuk halaman wallet dan laporan. */
export async function listWallets(
  db: DB,
  userId: string,
  opts: { includeArchived?: boolean; workspaceId?: string } = {},
): Promise<WalletWithBalance[]> {
  const memberships = await (await import("./access")).listMemberships(db, userId);
  let ids = memberships.map((m) => m.workspaceId);
  if (opts.workspaceId) ids = ids.filter((id) => id === opts.workspaceId);
  if (ids.length === 0) return [];
  const conds = [inArray(wallets.workspaceId, ids)];
  if (!opts.includeArchived) conds.push(isNull(wallets.archivedAt));
  const rows = await db.select().from(wallets).where(and(...conds)).orderBy(asc(wallets.sortOrder), asc(wallets.createdAt));
  const balances = await balancesFor(db, rows.map((r) => r.id));

  // Peringatan: tanggal saldo awal setelah transaksi pertama (G2-6).
  const firstTx = rows.length
    ? await db
        .select({ walletId: transactions.walletId, first: sql<Date>`min(${transactions.occurredAt})` })
        .from(transactions)
        .where(
          and(
            inArray(transactions.walletId, rows.map((r) => r.id)),
            ne(transactions.type, "opening"),
            isNull(transactions.deletedAt),
          ),
        )
        .groupBy(transactions.walletId)
    : [];
  const firstMap = new Map(firstTx.map((f) => [f.walletId, new Date(f.first)]));
  const openingMap = new Map<string, Date>();
  if (rows.length) {
    const op = await db
      .select({ walletId: transactions.walletId, at: transactions.occurredAt })
      .from(transactions)
      .where(and(inArray(transactions.walletId, rows.map((r) => r.id)), eq(transactions.type, "opening")));
    for (const o of op) openingMap.set(o.walletId, o.at);
  }

  const wsName = new Map(memberships.map((m) => [m.workspaceId, m.name]));
  return rows.map((w) => {
    const balance = balances.get(w.id) ?? 0;
    const first = firstMap.get(w.id);
    const openAt = openingMap.get(w.id);
    return {
      ...w,
      balance,
      workspaceName: wsName.get(w.workspaceId) ?? "",
      negativeWarning: balance < 0 && WARN_NEGATIVE.has(w.walletType),
      openingAfterFirstTx: !!(first && openAt && openAt > first),
    };
  });
}

/** Wallet yang boleh dipilih di form transaksi baru: aktif dan bisa ditulis. */
export async function listWritableWallets(db: DB, userId: string) {
  const all = await listWallets(db, userId);
  const ids = await workspaceIdsFor(db, userId);
  return all.filter((w) => ids.includes(w.workspaceId));
}
