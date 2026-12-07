/**
 * Log aktivitas: tampilan audit log (Blueprint F.13: hanya Owner/Admin workspace).
 * Isinya hanya dari workspace tempat user menjadi Owner/Admin, jadi tidak pernah
 * memuat aktivitas orang lain di workspace yang tidak bisa ia kelola (F2-131).
 */
import { and, desc, eq, inArray, lt } from "drizzle-orm";
import type { DB } from "@/db/client";
import { auditLogs, user } from "@/db/schema";
import { formatRupiah } from "@/lib/money";
import { listMemberships } from "./access";

export const ACTION_LABEL: Record<string, string> = {
  create: "Menambah", update: "Mengubah", delete: "Menghapus", restore: "Memulihkan", archive: "Mengarsipkan",
  unarchive: "Mengaktifkan lagi", merge: "Menggabungkan", revert: "Membatalkan",
};

export const ENTITY_LABEL: Record<string, string> = {
  transaction: "transaksi", transfer: "transfer", wallet: "wallet", category: "kategori", import_batch: "impor",
  refund: "refund", debt: "hutang/piutang", debt_payment: "pembayaran hutang/piutang", workspace: "workspace",
};

type Json = Record<string, unknown> | null;

/** Ringkasan satu baris yang mudah dibaca: nama/deskripsi dan nominal (kalau ada). */
function describe(before: Json, after: Json): string {
  const d = (after ?? before ?? {}) as Record<string, unknown>;
  const inner = (d.transaction as Record<string, unknown> | undefined) ?? d;
  const parts: string[] = [];
  const label = inner.description ?? inner.name ?? d.contactName ?? inner.fileName;
  if (typeof label === "string" && label) parts.push(label);
  const amount = inner.amount;
  if (typeof amount === "number") parts.push(formatRupiah(amount));
  return parts.join(" · ");
}

export type ActivityItem = {
  id: string;
  createdAt: Date;
  action: string;
  actionLabel: string;
  entityType: string;
  entityLabel: string;
  entityId: string | null;
  workspaceName: string;
  actorName: string;
  summary: string;
};

export async function listActivity(
  db: DB,
  userId: string,
  opts: { workspaceId?: string; before?: Date; limit?: number } = {},
): Promise<{ items: ActivityItem[]; nextBefore: Date | null; workspaces: { id: string; name: string }[] }> {
  const managed = (await listMemberships(db, userId)).filter((m) => m.role === "owner" || m.role === "admin");
  let ids = managed.map((m) => m.workspaceId);
  if (opts.workspaceId) ids = ids.filter((i) => i === opts.workspaceId);
  const workspaces = managed.map((m) => ({ id: m.workspaceId, name: m.name }));
  if (ids.length === 0) return { items: [], nextBefore: null, workspaces };
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const conds = [inArray(auditLogs.workspaceId, ids)];
  if (opts.before && !Number.isNaN(opts.before.getTime())) conds.push(lt(auditLogs.createdAt, opts.before));
  const rows = await db
    .select({ log: auditLogs, actorName: user.name })
    .from(auditLogs)
    .leftJoin(user, eq(user.id, auditLogs.userId))
    .where(and(...conds))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit + 1);
  const wsName = new Map(managed.map((m) => [m.workspaceId, m.name]));
  const items = rows.slice(0, limit).map(({ log, actorName }) => ({
    id: log.id,
    createdAt: log.createdAt,
    action: log.action,
    actionLabel: ACTION_LABEL[log.action] ?? log.action,
    entityType: log.entityType,
    entityLabel: ENTITY_LABEL[log.entityType] ?? log.entityType,
    entityId: log.entityId,
    workspaceName: wsName.get(log.workspaceId ?? "") ?? "",
    actorName: actorName ?? "Sistem",
    summary: describe(log.beforeData as Json, log.afterData as Json),
  }));
  return { items, nextBefore: rows.length > limit ? items[items.length - 1].createdAt : null, workspaces };
}
