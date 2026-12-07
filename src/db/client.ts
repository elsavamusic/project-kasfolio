/**
 * Koneksi database.
 *
 * - Ada DATABASE_URL (Neon / Postgres)  → pakai driver `pg`.
 * - Tidak ada DATABASE_URL (development) → pakai PGlite, Postgres kecil yang
 *   berjalan di dalam Node dan menyimpan data di folder `.data/pglite`.
 *   Jadi kamu bisa mencoba aplikasi tanpa membuat akun Neon dulu.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Schema = typeof schema;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DB = PgDatabase<PgQueryResultHKT, Schema, any>;

const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

declare global {
  var __kasfolioDb: Promise<DB> | undefined;
}

function resolveDatabaseUrl(): string | undefined {
  return process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL;
}

async function connect(): Promise<DB> {
  const url = resolveDatabaseUrl();
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const pool = new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
    // Neon free tier mematikan compute setelah 5 menit idle; tangkap error koneksi idle agar proses tidak crash.
    pool.on("error", (err) => {
      console.error("[db] Koneksi pool terputus:", err.message);
    });
    if (process.env.VERCEL) {
      const { attachDatabasePool } = await import("@vercel/functions");
      attachDatabasePool(pool);
    }
    return drizzle(pool, { schema }) as unknown as DB;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL wajib diisi di production.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
  mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzle(client, { schema });
  // Database lokal otomatis dibuat/di-update setiap aplikasi jalan.
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  console.log(`[db] Memakai database lokal PGlite di ${dataDir}`);
  return db as unknown as DB;
}

/** Satu koneksi bersama untuk seluruh aplikasi. */
export function getDb(): Promise<DB> {
  if (!globalThis.__kasfolioDb) {
    globalThis.__kasfolioDb = connect().catch((err) => {
      globalThis.__kasfolioDb = undefined;
      throw err;
    });
  }
  return globalThis.__kasfolioDb;
}

/** Cek koneksi database ringan untuk endpoint health check. */
export async function checkDbHealth(): Promise<boolean> {
  const db = await getDb();
  await db.execute(sql`select 1`);
  return true;
}
