/**
 * Penjaga isolasi data antar user.
 *
 * SEMUA akses data keuangan wajib lewat fungsi di file ini. Setiap fungsi
 * mengecek bahwa user adalah anggota aktif workspace pemilik data. Kalau bukan,
 * hasilnya "tidak ditemukan" (bukan "dilarang"), supaya tidak membocorkan
 * bahwa data itu ada (AC-05).
 */
import { and, eq, inArray } from "drizzle-orm";
import type { DB } from "@/db/client";
import { categories, transactions, wallets, workspaceMembers, workspaces } from "@/db/schema";
import { notFound, AppError } from "./errors";

export type Role = "owner" | "admin" | "finance" | "viewer";
export type Permission = "read" | "write" | "manage";

const ROLE_PERMS: Record<Role, Permission[]> = {
  owner: ["read", "write", "manage"],
  admin: ["read", "write", "manage"],
  finance: ["read", "write"],
  viewer: ["read"],
};

export type Membership = { workspaceId: string; role: Role; name: string; type: "personal" | "business" };

export async function listMemberships(db: DB, userId: string): Promise<Membership[]> {
  const rows = await db
    .select({
      workspaceId: workspaceMembers.workspaceId,
      role: workspaceMembers.role,
      name: workspaces.name,
      type: workspaces.type,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(and(eq(workspaceMembers.userId, userId), eq(workspaceMembers.status, "active")));
  return rows;
}

export async function workspaceIdsFor(db: DB, userId: string): Promise<string[]> {
  return (await listMemberships(db, userId)).map((m) => m.workspaceId);
}

/** Pastikan user boleh melakukan `perm` di workspace. */
export async function assertWorkspace(db: DB, userId: string, workspaceId: string, perm: Permission = "read") {
  if (!isUuid(workspaceId)) throw notFound("Workspace");
  const [m] = await db
    .select({ role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.status, "active"),
      ),
    );
  if (!m) throw notFound("Workspace");
  if (!ROLE_PERMS[m.role].includes(perm)) {
    throw new AppError("FORBIDDEN", "Kamu tidak punya izin untuk tindakan ini.");
  }
  return m.role;
}

/** Ambil wallet hanya jika user anggota workspace-nya. */
export async function getWalletFor(db: DB, userId: string, walletId: string, perm: Permission = "read") {
  if (!isUuid(walletId)) throw notFound("Wallet");
  const ids = await workspaceIdsFor(db, userId);
  if (ids.length === 0) throw notFound("Wallet");
  const [w] = await db
    .select()
    .from(wallets)
    .where(and(eq(wallets.id, walletId), inArray(wallets.workspaceId, ids)));
  if (!w) throw notFound("Wallet");
  await assertWorkspace(db, userId, w.workspaceId, perm);
  return w;
}

export async function getCategoryFor(db: DB, userId: string, categoryId: string, perm: Permission = "read") {
  if (!isUuid(categoryId)) throw notFound("Kategori");
  const ids = await workspaceIdsFor(db, userId);
  if (ids.length === 0) throw notFound("Kategori");
  const [c] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, categoryId), inArray(categories.workspaceId, ids)));
  if (!c) throw notFound("Kategori");
  await assertWorkspace(db, userId, c.workspaceId, perm);
  return c;
}

export async function getTransactionFor(db: DB, userId: string, txId: string, perm: Permission = "read") {
  if (!isUuid(txId)) throw notFound("Transaksi");
  const ids = await workspaceIdsFor(db, userId);
  if (ids.length === 0) throw notFound("Transaksi");
  const [t] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, txId), inArray(transactions.workspaceId, ids)));
  if (!t) throw notFound("Transaksi");
  await assertWorkspace(db, userId, t.workspaceId, perm);
  return t;
}

export function isUuid(s: unknown): s is string {
  return typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
