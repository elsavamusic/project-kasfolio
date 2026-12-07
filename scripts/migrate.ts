/**
 * Membuat/memperbarui tabel di database Neon.
 * Cara pakai: isi DATABASE_URL di .env.local, lalu jalankan `npm run db:migrate`.
 */
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

async function main() {
  // Neon menyarankan koneksi langsung (unpooled) untuk migrasi DDL agar tidak terganggu PgBouncer.
  const url =
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL;
  if (!url) {
    console.error("DATABASE_URL belum diisi. Salin .env.example menjadi .env.local lalu isi connection string Neon.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 15_000 });
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  await pool.end();
  console.log("Selesai: struktur database sudah terbaru.");
}

main().catch((err) => {
  console.error("Migrasi gagal:", err.message);
  process.exit(1);
});
