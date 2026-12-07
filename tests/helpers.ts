/**
 * Alat bantu test: setiap file test mendapat database Postgres baru yang kosong.
 * - Default: PGlite di memori (tidak perlu install apa pun).
 * - Kalau TEST_DATABASE_URL diisi (contoh postgres://user:pass@localhost:5432/postgres),
 *   test memakai Postgres sungguhan: dibuat database sementara lalu dihapus.
 */
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { DB } from "@/db/client";
import * as schema from "@/db/schema";
import { ensurePersonalWorkspace } from "@/server/workspaces";
import { eq } from "drizzle-orm";

const MIGRATIONS = path.join(__dirname, "..", "drizzle");

export async function setupTestDb(): Promise<{ db: DB; close: () => Promise<void> }> {
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const name = `kasfolio_test_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const admin = new Pool({ connectionString: url, max: 1 });
    await admin.query(`create database ${name}`);
    const u = new URL(url);
    u.pathname = `/${name}`;
    const pool = new Pool({ connectionString: u.toString(), max: 5 });
    // Saat database sementara dihapus di akhir test, koneksi yang tersisa diputus server: abaikan.
    pool.on("error", () => {});
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS });
    return {
      db: db as unknown as DB,
      close: async () => {
        await pool.end();
        await admin.query(`drop database if exists ${name} with (force)`);
        await admin.end();
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return { db: db as unknown as DB, close: () => client.close() };
}

/** Buat user langsung di database (tanpa lewat form daftar) + workspace Pribadi. */
export async function createTestUser(db: DB, name = "Budi") {
  const id = randomUUID();
  await db.insert(schema.user).values({
    id, name, email: `${name.toLowerCase()}-${id.slice(0, 6)}@contoh.id`, emailVerified: true,
  });
  const workspaceId = await ensurePersonalWorkspace(db, id);
  const cats = await db.select().from(schema.categories).where(eq(schema.categories.workspaceId, workspaceId));
  const cat = (name: string, kind: "income" | "expense" = "expense") => {
    const c = cats.find((x) => x.name === name && x.kind === kind);
    if (!c) throw new Error(`kategori ${name} tidak ada`);
    return c.id;
  };
  return { id, workspaceId, cat };
}

export const today = () => new Date().toISOString().slice(0, 10);

/** Tanggal N hari lalu dalam format YYYY-MM-DD (WIB). */
export function daysAgo(n: number) {
  const d = new Date(Date.now() - n * 86400000 + 7 * 3600000);
  return d.toISOString().slice(0, 10);
}

export async function expectError(p: Promise<unknown>, code?: string, messagePart?: string) {
  try {
    await p;
  } catch (err) {
    const e = err as { code?: string; message?: string };
    if (code && e.code !== code) throw new Error(`Diharapkan error ${code}, dapat ${e.code}: ${e.message}`);
    if (messagePart && !e.message?.toLowerCase().includes(messagePart.toLowerCase())) {
      throw new Error(`Pesan error "${e.message}" tidak mengandung "${messagePart}"`);
    }
    return e;
  }
  throw new Error("Diharapkan error, tetapi berhasil.");
}
