/**
 * Seed akun lokal + contoh data untuk uji coba di laptop (HANYA untuk PGlite lokal,
 * ditolak otomatis jika DATABASE_URL mengarah ke database produksi).
 * Jalankan: `npx tsx scripts/seed-local.ts`
 */
import { eq } from "drizzle-orm";
import { getDb } from "../src/db/client";
import * as schema from "../src/db/schema";
import { createAuth } from "../src/server/auth-config";
import { createBusinessWorkspace, ensurePersonalWorkspace } from "../src/server/workspaces";
import { createWallet } from "../src/server/wallets";
import { createTransaction, createTransfer } from "../src/server/transactions";
import { createDebt } from "../src/server/debts";

const DEMO_EMAIL = "yudha@elsava.web.id";
const DEMO_PASS = "12345678";
const DEMO_NAME = "Yudha Maulana Wibisono";

async function main() {
  if (process.env.DATABASE_URL) {
    console.error("Script seed-local hanya boleh dipakai untuk database lokal (tanpa DATABASE_URL).");
    process.exit(1);
  }

  const db = await getDb();
  const auth = createAuth(db);

  const [existing] = await db.select().from(schema.user).where(eq(schema.user.email, DEMO_EMAIL));
  let userId: string;

  if (existing) {
    userId = existing.id;
    await db.update(schema.user).set({ emailVerified: true, name: DEMO_NAME }).where(eq(schema.user.id, userId));
    console.log(`Akun lokal sudah ada & terverifikasi: ${DEMO_EMAIL}`);
    process.exit(0);
  }

  await auth.api.signUpEmail({
    body: { email: DEMO_EMAIL, password: DEMO_PASS, name: DEMO_NAME },
    headers: new Headers({ "user-agent": "seed-local" }),
  });

  const [u] = await db.select().from(schema.user).where(eq(schema.user.email, DEMO_EMAIL));
  if (!u) throw new Error("Gagal membuat akun lokal.");
  userId = u.id;
  await db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, userId));

  const personalWs = await ensurePersonalWorkspace(db, userId);
  const pCats = await db.select().from(schema.categories).where(eq(schema.categories.workspaceId, personalWs));
  const pCat = (name: string, kind: "income" | "expense" = "expense") =>
    pCats.find((c) => c.name === name && c.kind === kind)!.id;

  // Wallet Pribadi
  const bca = await createWallet(db, userId, {
    workspaceId: personalWs,
    name: "BCA Pribadi",
    walletType: "bank",
    openingBalance: 12_500_000,
    openingDate: "2026-07-01",
    color: "#2563EB",
  });
  const gopay = await createWallet(db, userId, {
    workspaceId: personalWs,
    name: "GoPay",
    walletType: "ewallet",
    openingBalance: 650_000,
    openingDate: "2026-07-01",
    color: "#0EA5E9",
  });
  const cash = await createWallet(db, userId, {
    workspaceId: personalWs,
    name: "Dompet Cash",
    walletType: "cash",
    openingBalance: 450_000,
    openingDate: "2026-07-01",
    color: "#16A34A",
  });

  // Contoh transaksi 4 bulan terakhir agar grafik interaktif langsung terlihat hidup
  const samples: Array<{
    walletId: string;
    type: "income" | "expense";
    amount: number;
    cat: string;
    date: string;
    desc: string;
  }> = [
    { walletId: bca.id, type: "income", amount: 9_500_000, cat: "Gaji", date: "2026-09-25", desc: "Gaji September" },
    { walletId: bca.id, type: "expense", amount: 2_100_000, cat: "Makanan", date: "2026-09-28", desc: "Makan & belanja bulanan" },
    { walletId: gopay.id, type: "expense", amount: 650_000, cat: "Transportasi", date: "2026-09-29", desc: "Bensin & tol" },
    { walletId: bca.id, type: "income", amount: 10_200_000, cat: "Gaji", date: "2026-10-25", desc: "Gaji Oktober" },
    { walletId: bca.id, type: "expense", amount: 1_850_000, cat: "Tagihan", date: "2026-10-27", desc: "Listrik, internet & air" },
    { walletId: cash.id, type: "expense", amount: 1_400_000, cat: "Makanan", date: "2026-10-28", desc: "Konsumsi harian" },
    { walletId: bca.id, type: "income", amount: 11_000_000, cat: "Gaji", date: "2026-11-25", desc: "Gaji November" },
    { walletId: bca.id, type: "expense", amount: 2_400_000, cat: "Belanja", date: "2026-11-26", desc: "Kebutuhan rumah" },
    { walletId: gopay.id, type: "expense", amount: 920_000, cat: "Hiburan", date: "2026-11-28", desc: "Nonton & nongkrong" },
    { walletId: bca.id, type: "income", amount: 11_500_000, cat: "Gaji", date: "2026-12-01", desc: "Gaji Desember" },
    { walletId: bca.id, type: "income", amount: 1_800_000, cat: "Bonus", date: "2026-12-03", desc: "Fee proyek freelance" },
    { walletId: gopay.id, type: "expense", amount: 1_250_000, cat: "Makanan", date: "2026-12-04", desc: "Makan & kopi minggu ini" },
    { walletId: bca.id, type: "expense", amount: 1_600_000, cat: "Tagihan", date: "2026-12-05", desc: "PLN + IndiHome Desember" },
    { walletId: cash.id, type: "expense", amount: 420_000, cat: "Transportasi", date: "2026-12-06", desc: "Pertamax & parkir" },
    { walletId: bca.id, type: "expense", amount: 750_000, cat: "Belanja", date: "2026-12-07", desc: "Superindo mingguan" },
  ];

  for (const s of samples) {
    await createTransaction(db, userId, {
      walletId: s.walletId,
      type: s.type,
      amount: s.amount,
      categoryId: pCat(s.cat, s.type),
      date: s.date,
      description: s.desc,
    });
  }

  // Workspace Usaha (contoh Elsava Picks)
  const biz = await createBusinessWorkspace(db, userId, { name: "Elsava Picks" });
  const bCats = await db.select().from(schema.categories).where(eq(schema.categories.workspaceId, biz.id));
  const bCat = (name: string, kind: "income" | "expense" = "expense") =>
    bCats.find((c) => c.name === name && c.kind === kind)!.id;

  const kasUsaha = await createWallet(db, userId, {
    workspaceId: biz.id,
    name: "Kas Elsava",
    walletType: "bank",
    openingBalance: 3_000_000,
    openingDate: "2026-11-01",
    color: "#7C3AED",
  });

  await createTransfer(db, userId, {
    fromWalletId: bca.id,
    toWalletId: kasUsaha.id,
    amount: 2_000_000,
    kind: "capital_injection",
    date: "2026-12-02",
    description: "Setoran modal stok pick Desember",
  });

  await createTransaction(db, userId, {
    walletId: kasUsaha.id,
    type: "income",
    amount: 4_850_000,
    categoryId: bCat("Penjualan", "income"),
    date: "2026-12-05",
    description: "Penjualan Shopee & TikTok Shop",
  });
  await createTransaction(db, userId, {
    walletId: kasUsaha.id,
    type: "expense",
    amount: 1_450_000,
    categoryId: bCat("Bahan Baku", "expense"),
    date: "2026-12-05",
    description: "Bahan pick & cetak custom",
  });
  await createTransaction(db, userId, {
    walletId: kasUsaha.id,
    type: "expense",
    amount: 350_000,
    categoryId: bCat("Marketing", "expense"),
    date: "2026-12-06",
    description: "Iklan Shopee Ads",
  });

  await createDebt(db, userId, {
    workspaceId: biz.id,
    kind: "receivable",
    contactName: "Komunitas Gitar Bandung",
    amount: 1_200_000,
    issuedOn: "2026-12-04",
    dueOn: "2026-12-18",
    description: "PO 200 pcs custom guitar pick",
  });

  console.log("✓ Seed lokal berhasil!");
  console.log(`  Email    : ${DEMO_EMAIL}`);
  console.log(`  Password : ${DEMO_PASS}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed gagal:", err);
  process.exit(1);
});
