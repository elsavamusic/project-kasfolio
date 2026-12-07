/**
 * Cek kesehatan data (saldo, transfer, kategori). Cara pakai: `npm run reconcile`.
 */
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

async function main() {
  const { getDb } = await import("../src/db/client");
  const { reconcile } = await import("../src/server/reconcile");
  const report = await reconcile(await getDb());
  if (report.ok) console.log("✓ Data sehat: tidak ada selisih.");
  else {
    console.log(`✗ Ditemukan ${report.problems.length} masalah:`);
    for (const p of report.problems) console.log(" -", p);
    process.exitCode = 1;
  }
  process.exit();
}
main();
