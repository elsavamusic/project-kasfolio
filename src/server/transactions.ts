/**
 * Transaksi: pemasukan, pengeluaran, transfer, penyesuaian (adjustment).
 *
 * Aturan utama (Blueprint F):
 * - amount selalu positif, direction +1/-1.
 * - Transfer = 1 baris `transfers` + 2 kaki (transfer_out, transfer_in) dengan transfer_id sama.
 *   Biaya admin = expense terpisah, sehingga kedua kaki tetap sama nominalnya.
 * - Semua perubahan transfer dilakukan dalam satu transaksi database (tidak ada kaki yatim).
 * - Hapus = soft delete, bisa dipulihkan dari Sampah.
 */
import { and, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { DB } from "@/db/client";
import { categories, debtPayments, debts, transactions, transfers, wallets, workspaces, TRANSFER_KINDS, type TransferKind } from "@/db/schema";
import { localDateRange, localDateTimeToUtc, toLocalDateString } from "@/lib/dates";
import { formatRupiah, parseRupiah } from "@/lib/money";
import { getCategoryFor, getTransactionFor, getWalletFor, isUuid, listMemberships, workspaceIdsFor } from "./access";
import { audit } from "./audit";
import { AppError, conflict, invalid, isUniqueViolation, notFound } from "./errors";
import { balancesFor, getUserTimezone } from "./wallets";
import { getSystemCategoryId } from "./workspaces";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
type Exec = DB | Tx;

const ONE_YEAR_MS = 366 * 24 * 60 * 60 * 1000;
export const TRASH_DAYS = 30;

/* ------------------------------ Validasi umum ------------------------------ */

export function parseAmount(raw: unknown, field = "amount"): number {
  const r = parseRupiah(raw);
  if (!r.ok) throw invalid(r.error, field);
  return r.value;
}

/** Tanggal masa depan > 1 tahun ditolak; ≤ 1 tahun diberi status pending (G.1). */
export function parseOccurred(dateStr: unknown, timeStr: unknown, tz: string, now = new Date()) {
  if (typeof dateStr !== "string" || dateStr.trim() === "") throw invalid("Tanggal wajib diisi.", "date");
  const time = typeof timeStr === "string" ? timeStr.trim() : "";
  // Tanpa jam, "hari ini" berarti sekarang. Bawaan pukul 12:00 membuat catatan pagi hari jadi terjadwal.
  const at = !time && dateStr === toLocalDateString(now, tz) ? now : localDateTimeToUtc(dateStr, time, tz);
  if (!at) throw invalid("Tanggal atau jam tidak valid.", "date");
  if (at.getTime() - now.getTime() > ONE_YEAR_MS) {
    throw invalid("Tanggal lebih dari 1 tahun ke depan tidak diizinkan.", "date");
  }
  const status: "cleared" | "pending" = at.getTime() > now.getTime() ? "pending" : "cleared";
  return { at, status };
}

export function cleanText(raw: unknown, max: number, label: string, field: string): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== "string") throw invalid(`${label} tidak valid.`, field);
  const s = raw.trim();
  if (s.length > max) throw invalid(`${label} maksimal ${max} karakter.`, field);
  return s === "" ? null : s;
}

export async function assertCategoryUsable(
  db: Exec,
  workspaceId: string,
  categoryId: unknown,
  kind: "income" | "expense",
) {
  if (!categoryId) throw invalid("Kategori wajib dipilih.", "categoryId");
  if (!isUuid(categoryId)) throw invalid("Kategori tidak ditemukan.", "categoryId");
  const [c] = await db.select().from(categories).where(eq(categories.id, categoryId));
  // Kategori dari workspace lain diperlakukan sama dengan tidak ada (isolasi data).
  if (!c || c.workspaceId !== workspaceId) {
    throw invalid("Kategori tidak ditemukan di workspace wallet ini. Pilih kategori lain.", "categoryId");
  }
  if (c.kind !== kind) {
    throw invalid(
      kind === "income" ? "Kategori ini untuk pengeluaran, bukan pemasukan." : "Kategori ini untuk pemasukan, bukan pengeluaran.",
      "categoryId",
    );
  }
  if (c.archivedAt) throw invalid("Kategori ini sudah diarsipkan.", "categoryId");
  return c;
}

export function assertWalletActive(w: { archivedAt: Date | null; name: string }, field = "walletId") {
  if (w.archivedAt) throw invalid(`Wallet "${w.name}" sudah diarsipkan.`, field);
}

async function isFeeTransaction(db: Exec, txId: string) {
  const [t] = await db
    .select({ id: transfers.id })
    .from(transfers)
    .where(eq(transfers.feeTransactionId, txId));
  return t?.id ?? null;
}

export async function findByIdempotency(db: Exec, userId: string, key: string) {
  const [t] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.createdBy, userId), eq(transactions.idempotencyKey, key)));
  return t ?? null;
}

export function cleanKey(key: unknown): string | null {
  if (typeof key !== "string" || key.trim() === "") return null;
  return key.trim().slice(0, 100);
}

/* --------------------------- Pemasukan / pengeluaran --------------------------- */

export type CreateTxInput = {
  walletId: string;
  type: "income" | "expense";
  amount: unknown;
  categoryId: string;
  date: string;
  time?: string;
  description?: string;
  notes?: string;
  idempotencyKey?: string;
};

export async function createTransaction(db: DB, userId: string, input: CreateTxInput) {
  if (input.type !== "income" && input.type !== "expense") throw invalid("Jenis transaksi tidak valid.", "type");
  const key = cleanKey(input.idempotencyKey);
  if (key) {
    const existing = await findByIdempotency(db, userId, key);
    if (existing) return existing; // Klik ganda: kembalikan transaksi yang sudah ada (AC-24).
  }
  const amount = parseAmount(input.amount);
  const wallet = await getWalletFor(db, userId, input.walletId, "write");
  assertWalletActive(wallet);
  await assertCategoryUsable(db, wallet.workspaceId, input.categoryId, input.type);
  const tz = await getUserTimezone(db, userId);
  const { at, status } = parseOccurred(input.date, input.time, tz);
  const description = cleanText(input.description, 200, "Deskripsi", "description");
  const notes = cleanText(input.notes, 1000, "Catatan", "notes");

  try {
    return await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(transactions)
        .values({
          workspaceId: wallet.workspaceId,
          walletId: wallet.id,
          categoryId: input.categoryId,
          type: input.type,
          amount,
          direction: input.type === "income" ? 1 : -1,
          occurredAt: at,
          status,
          description,
          notes,
          idempotencyKey: key,
          createdBy: userId,
        })
        .returning();
      await audit(tx, { workspaceId: row.workspaceId, userId, action: "create", entityType: "transaction", entityId: row.id, after: row });
      return row;
    });
  } catch (err) {
    if (key && isUniqueViolation(err)) {
      const existing = await findByIdempotency(db, userId, key);
      if (existing) return existing;
    }
    throw err;
  }
}

/* --------------------- Pengaman refund & pembayaran hutang --------------------- */

/** Total refund aktif atas satu transaksi (bisa mengecualikan satu refund). */
async function refundedTotal(db: Exec, originalId: string, exceptId?: string) {
  const conds = [eq(transactions.refundOfId, originalId), isNull(transactions.deletedAt)];
  if (exceptId) conds.push(ne(transactions.id, exceptId));
  const [r] = await db.select({ s: sql<string>`coalesce(sum(${transactions.amount}), 0)` }).from(transactions).where(and(...conds));
  return Number(r.s);
}

/** Jika transaksi ini pembayaran hutang/piutang: data hutangnya. */
async function debtOfPayment(db: Exec, txId: string) {
  const [r] = await db
    .select({ debt: debts })
    .from(debtPayments)
    .innerJoin(debts, eq(debts.id, debtPayments.debtId))
    .where(eq(debtPayments.transactionId, txId));
  return r?.debt ?? null;
}

/** Σ pembayaran aktif sebuah hutang (bisa mengecualikan satu transaksi). */
export async function debtPaidTotal(db: Exec, debtId: string, exceptTxId?: string) {
  const conds = [eq(debtPayments.debtId, debtId), isNull(transactions.deletedAt)];
  if (exceptTxId) conds.push(ne(transactions.id, exceptTxId));
  const [r] = await db
    .select({ s: sql<string>`coalesce(sum(${transactions.amount}), 0)` })
    .from(debtPayments)
    .innerJoin(transactions, eq(transactions.id, debtPayments.transactionId))
    .where(and(...conds));
  return Number(r.s);
}

/** Pembayaran (baru/diubah/dipulihkan) tidak boleh membuat total bayar > nominal hutang (F.9). */
async function assertPaymentFits(db: Exec, debt: typeof debts.$inferSelect, txId: string, amount: number) {
  const paid = await debtPaidTotal(db, debt.id, txId);
  if (paid + amount > debt.amount) {
    throw invalid(`Pembayaran melebihi sisa ${debt.kind === "receivable" ? "piutang" : "hutang"} (sisa ${formatRupiah(debt.amount - paid)}).`, "amount");
  }
}

export type UpdateTxInput = {
  expectedVersion: number;
  walletId?: string;
  categoryId?: string;
  amount?: unknown;
  date?: string;
  time?: string;
  description?: string;
  notes?: string;
};

export async function updateTransaction(db: DB, userId: string, txId: string, input: UpdateTxInput) {
  const before = await getTransactionFor(db, userId, txId, "write");
  if (before.deletedAt) throw invalid("Transaksi ini ada di Sampah. Pulihkan dulu sebelum mengubah.");
  if (before.transferId) throw invalid("Ini bagian dari transfer. Ubah lewat form transfer.");
  if (await isFeeTransaction(db, txId)) throw invalid("Biaya admin ini bagian dari transfer. Ubah lewat form transfer.");
  if (before.type === "opening") throw invalid("Saldo awal diubah lewat pengaturan wallet.");
  if (before.type !== "income" && before.type !== "expense") {
    throw invalid("Transaksi jenis ini tidak bisa diubah. Hapus lalu buat ulang.");
  }
  if (input.expectedVersion !== before.version) {
    throw conflict("Data sudah berubah di tempat lain. Muat ulang halaman lalu coba lagi.");
  }

  let workspaceId = before.workspaceId;
  let walletId = before.walletId;
  if (input.walletId && input.walletId !== before.walletId) {
    const w = await getWalletFor(db, userId, input.walletId, "write");
    assertWalletActive(w);
    walletId = w.id;
    workspaceId = w.workspaceId;
  }
  const categoryId = input.categoryId ?? before.categoryId;
  if (workspaceId !== before.workspaceId && (!input.categoryId || input.categoryId === before.categoryId)) {
    throw invalid("Wallet baru ada di workspace lain. Ganti kategorinya dengan kategori workspace itu.", "categoryId");
  }
  if (categoryId !== before.categoryId || workspaceId !== before.workspaceId) {
    await assertCategoryUsable(db, workspaceId, categoryId, before.type);
  }
  const amount = input.amount !== undefined ? parseAmount(input.amount) : before.amount;
  const tz = await getUserTimezone(db, userId);
  let occurredAt = before.occurredAt;
  let status = before.status;
  if (input.date !== undefined) {
    const p = parseOccurred(input.date, input.time, tz);
    occurredAt = p.at;
    status = p.status;
  }
  const description = input.description !== undefined ? cleanText(input.description, 200, "Deskripsi", "description") : before.description;
  const notes = input.notes !== undefined ? cleanText(input.notes, 1000, "Catatan", "notes") : before.notes;

  // Transaksi yang sudah di-refund: nominal tidak boleh di bawah total refund, workspace tidak boleh pindah (F2-067).
  const refunded = await refundedTotal(db, txId);
  if (refunded > 0) {
    if (amount < refunded) throw invalid(`Nominal tidak boleh lebih kecil dari total refund (${formatRupiah(refunded)}).`, "amount");
    if (workspaceId !== before.workspaceId) throw invalid("Transaksi yang sudah di-refund tidak bisa dipindah ke workspace lain.", "walletId");
  }
  // Pembayaran hutang/piutang: tetap di workspace yang sama dan tidak melebihi sisa (F2-109).
  const debt = await debtOfPayment(db, txId);
  if (debt) {
    if (workspaceId !== debt.workspaceId) throw invalid("Pembayaran hutang/piutang harus tetap di workspace yang sama.", "walletId");
    if (amount !== before.amount) await assertPaymentFits(db, debt, txId, amount);
  }

  return db.transaction(async (tx) => {
    if (refunded > 0 && categoryId !== before.categoryId) {
      // Refund mengikuti kategori transaksi aslinya.
      await tx.update(transactions).set({ categoryId, updatedAt: new Date() }).where(eq(transactions.refundOfId, txId));
    }
    const updated = await tx
      .update(transactions)
      .set({
        walletId, workspaceId, categoryId, amount, occurredAt, status, description, notes,
        version: before.version + 1, updatedAt: new Date(),
      })
      .where(and(eq(transactions.id, txId), eq(transactions.version, before.version)))
      .returning();
    if (updated.length === 0) throw conflict("Data sudah berubah di tempat lain. Muat ulang halaman lalu coba lagi.");
    await audit(tx, { workspaceId, userId, action: "update", entityType: "transaction", entityId: txId, before, after: updated[0] });
    return updated[0];
  });
}

/** Hapus (pindah ke Sampah). Kaki transfer → seluruh transfer ikut terhapus (AC-33). */
export async function deleteTransaction(db: DB, userId: string, txId: string) {
  const before = await getTransactionFor(db, userId, txId, "write");
  if (before.transferId) return deleteTransfer(db, userId, before.transferId);
  if (await isFeeTransaction(db, txId)) throw invalid("Biaya admin ini bagian dari transfer. Ubah atau hapus transfernya.");
  if (before.type === "opening") throw invalid("Saldo awal diubah lewat pengaturan wallet.");
  if (before.deletedAt) return before;
  const stamp = new Date();
  return db.transaction(async (tx) => {
    const [after] = await tx
      .update(transactions)
      .set({ deletedAt: stamp, version: before.version + 1, updatedAt: stamp })
      .where(eq(transactions.id, txId))
      .returning();
    // Refund atas transaksi ini ikut ke Sampah dengan cap waktu yang sama (F.7.5).
    const refunds = await tx
      .update(transactions)
      .set({ deletedAt: stamp, version: sql`${transactions.version} + 1`, updatedAt: stamp })
      .where(and(eq(transactions.refundOfId, txId), isNull(transactions.deletedAt)))
      .returning({ id: transactions.id });
    await audit(tx, {
      workspaceId: before.workspaceId, userId, action: "delete", entityType: "transaction", entityId: txId, before,
      after: refunds.length ? { refundsDeleted: refunds.map((r) => r.id) } : undefined,
    });
    return after;
  });
}

export async function restoreTransaction(db: DB, userId: string, txId: string) {
  const before = await getTransactionFor(db, userId, txId, "write");
  if (before.transferId) return restoreTransfer(db, userId, before.transferId);
  const feeOf = await isFeeTransaction(db, txId);
  if (feeOf) return restoreTransfer(db, userId, feeOf);
  if (!before.deletedAt) return before;
  if (before.refundOfId) {
    const [orig] = await db.select().from(transactions).where(eq(transactions.id, before.refundOfId));
    if (!orig || orig.deletedAt) throw invalid("Transaksi asli refund ini ada di Sampah. Pulihkan transaksi aslinya dulu.");
    if ((await refundedTotal(db, orig.id)) + before.amount > orig.amount) {
      throw invalid("Memulihkan refund ini membuat total refund melebihi nominal transaksi asli.");
    }
  }
  const debt = await debtOfPayment(db, txId);
  if (debt) {
    if (debt.deletedAt) throw invalid("Hutang/piutang untuk pembayaran ini sudah dihapus.");
    await assertPaymentFits(db, debt, txId, before.amount);
  }
  const deletedAt = before.deletedAt;
  return db.transaction(async (tx) => {
    const [after] = await tx
      .update(transactions)
      .set({ deletedAt: null, version: before.version + 1, updatedAt: new Date() })
      .where(eq(transactions.id, txId))
      .returning();
    // Refund yang ikut terhapus bersama transaksi ini ikut dipulihkan.
    await tx
      .update(transactions)
      .set({ deletedAt: null, version: sql`${transactions.version} + 1`, updatedAt: new Date() })
      .where(and(eq(transactions.refundOfId, txId), eq(transactions.deletedAt, deletedAt)));
    await audit(tx, { workspaceId: before.workspaceId, userId, action: "restore", entityType: "transaction", entityId: txId, after });
    return after;
  });
}

/* ---------------------------------- Refund ---------------------------------- */

export type RefundInput = {
  originalId: string;
  amount: unknown;
  walletId?: string;
  date: string;
  time?: string;
  description?: string;
  idempotencyKey?: string;
};

/**
 * Refund terhubung ke transaksi asli (F.7):
 * - refund pengeluaran = uang kembali (+1), mengurangi pengeluaran kategori aslinya;
 * - refund penjualan/pemasukan = uang keluar (−1), mengurangi omzet/pemasukan.
 * Total refund tidak boleh melebihi nominal asli.
 */
export async function createRefund(db: DB, userId: string, input: RefundInput) {
  const key = cleanKey(input.idempotencyKey);
  if (key) {
    const existing = await findByIdempotency(db, userId, key);
    if (existing) return existing;
  }
  const original = await getTransactionFor(db, userId, input.originalId, "write");
  if (original.type !== "income" && original.type !== "expense") {
    throw invalid("Refund hanya untuk transaksi pemasukan atau pengeluaran.");
  }
  if (original.deletedAt) throw invalid("Transaksi asli ada di Sampah. Pulihkan dulu sebelum membuat refund.");
  if (await isFeeTransaction(db, original.id)) throw invalid("Biaya admin transfer tidak bisa di-refund.");
  if (await debtOfPayment(db, original.id)) throw invalid("Pembayaran hutang/piutang tidak bisa di-refund. Hapus pembayarannya saja.");
  const amount = parseAmount(input.amount);
  const wallet = await getWalletFor(db, userId, input.walletId || original.walletId, "write");
  if (wallet.workspaceId !== original.workspaceId) throw invalid("Refund harus ke wallet di workspace yang sama dengan transaksi asli.", "walletId");
  assertWalletActive(wallet);
  const tz = await getUserTimezone(db, userId);
  const { at, status } = parseOccurred(input.date, input.time, tz);
  const description = cleanText(input.description, 200, "Deskripsi", "description") ?? `Refund: ${original.description ?? "transaksi"}`.slice(0, 200);

  try {
    return await db.transaction(async (tx) => {
      // Kunci baris asli supaya 2 refund bersamaan tidak lolos bersama-sama.
      await tx.select({ id: transactions.id }).from(transactions).where(eq(transactions.id, original.id)).for("update");
      const already = await refundedTotal(tx, original.id);
      if (already + amount > original.amount) {
        throw invalid(`Refund melebihi nominal transaksi asli (sisa yang bisa di-refund ${formatRupiah(original.amount - already)}).`, "amount");
      }
      const [row] = await tx
        .insert(transactions)
        .values({
          workspaceId: wallet.workspaceId, walletId: wallet.id, categoryId: original.categoryId, type: "refund", amount,
          direction: original.type === "expense" ? 1 : -1, occurredAt: at, status, description,
          refundOfId: original.id, idempotencyKey: key, createdBy: userId,
        })
        .returning();
      await audit(tx, { workspaceId: row.workspaceId, userId, action: "create", entityType: "refund", entityId: row.id, after: row });
      return row;
    });
  } catch (err) {
    if (key && isUniqueViolation(err)) {
      const existing = await findByIdempotency(db, userId, key);
      if (existing) return existing;
    }
    throw err;
  }
}

/** Refund-refund aktif milik satu transaksi (untuk halaman detail). */
export async function listRefundsOf(db: DB, userId: string, originalId: string) {
  const original = await getTransactionFor(db, userId, originalId);
  const rows = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.refundOfId, original.id), isNull(transactions.deletedAt)))
    .orderBy(desc(transactions.occurredAt));
  return { items: rows, total: rows.reduce((s, r) => s + r.amount, 0), remaining: original.amount - rows.reduce((s, r) => s + r.amount, 0) };
}

/* -------------------------------- Adjustment -------------------------------- */

/** User mengisi saldo sebenarnya; sistem membuat 1 transaksi selisih (F.8). */
export async function createAdjustment(
  db: DB,
  userId: string,
  input: { walletId: string; actualBalance: unknown; reason: string },
) {
  const wallet = await getWalletFor(db, userId, input.walletId, "write");
  assertWalletActive(wallet);
  const r = parseRupiah(input.actualBalance, { allowNegative: true, allowZero: true });
  if (!r.ok) throw invalid(r.error, "actualBalance");
  const reason = cleanText(input.reason, 200, "Alasan", "reason");
  if (!reason) throw invalid("Alasan penyesuaian wajib diisi.", "reason");
  const current = (await balancesFor(db, [wallet.id])).get(wallet.id) ?? 0;
  const diff = r.value - current;
  if (diff === 0) throw invalid("Saldo sudah sama, tidak ada selisih yang perlu disesuaikan.", "actualBalance");
  if (Math.abs(diff) > 999_999_999_999) throw invalid("Selisih terlalu besar.", "actualBalance");
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(transactions)
      .values({
        workspaceId: wallet.workspaceId,
        walletId: wallet.id,
        type: "adjustment",
        amount: Math.abs(diff),
        direction: diff > 0 ? 1 : -1,
        occurredAt: new Date(),
        description: `Penyesuaian: ${reason}`,
        createdBy: userId,
      })
      .returning();
    await audit(tx, { workspaceId: row.workspaceId, userId, action: "create", entityType: "transaction", entityId: row.id, after: row });
    return row;
  });
}

/* --------------------------------- Transfer --------------------------------- */

export type TransferInput = {
  fromWalletId: string;
  toWalletId: string;
  amount: unknown;
  /** Jenis transfer (F.5). Kosong = transfer biasa. */
  kind?: string;
  fee?: unknown;
  date: string;
  time?: string;
  description?: string;
  idempotencyKey?: string;
};

type TransferHooks = { afterFirstLeg?: () => void | Promise<void> };

function parseFee(raw: unknown): number {
  if (raw === undefined || raw === null || raw === "") return 0;
  const r = parseRupiah(raw, { allowZero: true });
  if (!r.ok) throw invalid(`Biaya admin: ${r.error}`, "fee");
  return r.value;
}

export const TRANSFER_KIND_LABEL: Record<TransferKind, string> = {
  regular: "Transfer biasa",
  capital_injection: "Setoran modal",
  owner_loan: "Pinjaman pemilik",
  owner_draw: "Prive (ambil untuk pribadi)",
  loan_repayment: "Pengembalian pinjaman pemilik",
};

function parseKind(raw: unknown): TransferKind {
  if (raw === undefined || raw === null || raw === "") return "regular";
  if (!(TRANSFER_KINDS as readonly string[]).includes(raw as string)) throw invalid("Jenis transfer tidak dikenal.", "kind");
  return raw as TransferKind;
}

/**
 * Setoran modal & pinjaman pemilik: Pribadi → Usaha. Prive & pengembalian: Usaha → Pribadi.
 * Keduanya harus milik orang yang sama (pemilik usaha).
 */
async function assertKindDirection(db: Exec, kind: TransferKind, fromWsId: string, toWsId: string) {
  if (kind === "regular") return;
  const rows = await db.select().from(workspaces).where(inArray(workspaces.id, [fromWsId, toWsId]));
  const from = rows.find((r) => r.id === fromWsId)!;
  const to = rows.find((r) => r.id === toWsId)!;
  const intoBusiness = kind === "capital_injection" || kind === "owner_loan";
  const ok = intoBusiness
    ? from.type === "personal" && to.type === "business"
    : from.type === "business" && to.type === "personal";
  if (!ok) {
    throw invalid(
      intoBusiness
        ? `${TRANSFER_KIND_LABEL[kind]} harus dari wallet Pribadi ke wallet Usaha.`
        : `${TRANSFER_KIND_LABEL[kind]} harus dari wallet Usaha ke wallet Pribadi.`,
      "kind",
    );
  }
  if (from.ownerId !== to.ownerId) throw invalid(`${TRANSFER_KIND_LABEL[kind]} hanya bisa antara usaha dan uang pribadi pemiliknya.`, "kind");
}

/** Hutang usaha ke pemilik = Σ pinjaman pemilik − Σ pengembalian (dihitung dari transfer aktif). */
export async function ownerLoanOutstanding(db: Pick<DB, "select">, businessWorkspaceId: string): Promise<number> {
  const fw = alias(wallets, "fw");
  const tw = alias(wallets, "tw");
  const [r] = await db
    .select({
      loan: sql<string>`coalesce(sum(case when ${transfers.transferKind} = 'owner_loan' and ${tw.workspaceId} = ${businessWorkspaceId} then ${transfers.amount} else 0 end), 0)`,
      repaid: sql<string>`coalesce(sum(case when ${transfers.transferKind} = 'loan_repayment' and ${fw.workspaceId} = ${businessWorkspaceId} then ${transfers.amount} else 0 end), 0)`,
    })
    .from(transfers)
    .innerJoin(fw, eq(fw.id, transfers.fromWalletId))
    .innerJoin(tw, eq(tw.id, transfers.toWalletId))
    .where(and(isNull(transfers.deletedAt), inArray(transfers.transferKind, ["owner_loan", "loan_repayment"])));
  return Number(r.loan) - Number(r.repaid);
}

/** Dipanggil di akhir perubahan transfer: hutang ke pemilik tidak boleh jadi negatif (F2-044, F2-048). */
async function assertOwnerLoansValid(tx: Exec, workspaceIds: string[], message: string) {
  const unique = [...new Set(workspaceIds)];
  const biz = unique.length
    ? await tx.select({ id: workspaces.id }).from(workspaces).where(and(inArray(workspaces.id, unique), eq(workspaces.type, "business")))
    : [];
  for (const b of biz) {
    const left = await ownerLoanOutstanding(tx, b.id);
    if (left < 0) throw invalid(message.replace("{sisa}", formatRupiah(left + 0)), "amount");
  }
}

async function loanRepaymentMessage(db: Exec, businessWsId: string) {
  const left = await ownerLoanOutstanding(db, businessWsId);
  return `Pengembalian melebihi sisa hutang usaha ke pemilik (sisa ${formatRupiah(Math.max(left, 0))}).`;
}

export async function createTransfer(db: DB, userId: string, input: TransferInput, hooks: TransferHooks = {}) {
  const key = cleanKey(input.idempotencyKey);
  if (key) {
    const existing = await findByIdempotency(db, userId, key);
    if (existing?.transferId) return getTransferRow(db, existing.transferId);
  }
  if (input.fromWalletId === input.toWalletId) throw invalid("Wallet asal dan tujuan harus berbeda.", "toWalletId");
  const amount = parseAmount(input.amount);
  const fee = parseFee(input.fee);
  const kind = parseKind(input.kind);
  const from = await getWalletFor(db, userId, input.fromWalletId, "write");
  const to = await getWalletFor(db, userId, input.toWalletId, "write");
  assertWalletActive(from, "fromWalletId");
  assertWalletActive(to, "toWalletId");
  await assertKindDirection(db, kind, from.workspaceId, to.workspaceId);
  const loanMsg = kind === "loan_repayment" ? await loanRepaymentMessage(db, from.workspaceId) : "";
  const tz = await getUserTimezone(db, userId);
  const { at, status } = parseOccurred(input.date, input.time, tz);
  const description = cleanText(input.description, 200, "Deskripsi", "description");
  const feeCategory = fee > 0 ? await getSystemCategoryId(db, from.workspaceId, "admin_fee") : null;
  if (fee > 0 && !feeCategory) throw invalid('Kategori "Biaya Admin" tidak ditemukan di workspace wallet asal.');

  try {
    return await db.transaction(async (tx) => {
      const [tr] = await tx
        .insert(transfers)
        .values({
          fromWalletId: from.id, toWalletId: to.id, amount, feeAmount: fee,
          transferKind: kind, occurredAt: at, description, createdBy: userId,
        })
        .returning();
      const label = description ?? (kind === "regular" ? `Transfer ${from.name} → ${to.name}` : `${TRANSFER_KIND_LABEL[kind]}: ${from.name} → ${to.name}`);
      await tx.insert(transactions).values({
        workspaceId: from.workspaceId, walletId: from.id, type: "transfer_out", amount, direction: -1,
        occurredAt: at, status, description: label, transferId: tr.id, idempotencyKey: key, createdBy: userId,
      });
      await hooks.afterFirstLeg?.();
      await tx.insert(transactions).values({
        workspaceId: to.workspaceId, walletId: to.id, type: "transfer_in", amount, direction: 1,
        occurredAt: at, status, description: label, transferId: tr.id, createdBy: userId,
      });
      let feeTransactionId: string | null = null;
      if (fee > 0) {
        const [feeRow] = await tx
          .insert(transactions)
          .values({
            workspaceId: from.workspaceId, walletId: from.id, categoryId: feeCategory, type: "expense", amount: fee,
            direction: -1, occurredAt: at, status, description: `Biaya admin: ${label}`, createdBy: userId,
          })
          .returning({ id: transactions.id });
        feeTransactionId = feeRow.id;
        await tx.update(transfers).set({ feeTransactionId }).where(eq(transfers.id, tr.id));
      }
      if (kind === "loan_repayment") await assertOwnerLoansValid(tx, [from.workspaceId], loanMsg);
      const result = { ...tr, feeTransactionId };
      await audit(tx, { workspaceId: from.workspaceId, userId, action: "create", entityType: "transfer", entityId: tr.id, after: result });
      return result;
    });
  } catch (err) {
    if (key && isUniqueViolation(err)) {
      const existing = await findByIdempotency(db, userId, key);
      if (existing?.transferId) return getTransferRow(db, existing.transferId);
    }
    throw err;
  }
}

async function getTransferRow(db: Exec, transferId: string) {
  const [t] = await db.select().from(transfers).where(eq(transfers.id, transferId));
  if (!t) throw notFound("Transfer");
  return t;
}

/** Ambil transfer hanya jika user anggota workspace kedua wallet-nya. */
export async function getTransferFor(db: DB, userId: string, transferId: string, perm: "read" | "write" = "read") {
  if (!isUuid(transferId)) throw notFound("Transfer");
  const t = await getTransferRow(db, transferId).catch(() => null);
  if (!t) throw notFound("Transfer");
  try {
    await getWalletFor(db, userId, t.fromWalletId, perm);
    await getWalletFor(db, userId, t.toWalletId, perm);
  } catch (err) {
    if (err instanceof AppError) throw notFound("Transfer");
    throw err;
  }
  return t;
}

export type UpdateTransferInput = Partial<Omit<TransferInput, "idempotencyKey">> & { expectedVersion: number };

/** Edit transfer: kedua kaki dan biaya admin berubah bersamaan (G2-11). */
export async function updateTransfer(db: DB, userId: string, transferId: string, input: UpdateTransferInput) {
  const before = await getTransferFor(db, userId, transferId, "write");
  if (before.deletedAt) throw invalid("Transfer ini ada di Sampah. Pulihkan dulu sebelum mengubah.");
  if (input.expectedVersion !== before.version) {
    throw conflict("Data sudah berubah di tempat lain. Muat ulang halaman lalu coba lagi.");
  }
  const fromId = input.fromWalletId ?? before.fromWalletId;
  const toId = input.toWalletId ?? before.toWalletId;
  if (fromId === toId) throw invalid("Wallet asal dan tujuan harus berbeda.", "toWalletId");
  const from = await getWalletFor(db, userId, fromId, "write");
  const to = await getWalletFor(db, userId, toId, "write");
  if (fromId !== before.fromWalletId) assertWalletActive(from, "fromWalletId");
  if (toId !== before.toWalletId) assertWalletActive(to, "toWalletId");
  const amount = input.amount !== undefined ? parseAmount(input.amount) : before.amount;
  const fee = input.fee !== undefined ? parseFee(input.fee) : before.feeAmount;
  const kind = input.kind !== undefined ? parseKind(input.kind) : before.transferKind;
  await assertKindDirection(db, kind, from.workspaceId, to.workspaceId);
  const tz = await getUserTimezone(db, userId);
  let at = before.occurredAt;
  let status: "cleared" | "pending" = at.getTime() > Date.now() ? "pending" : "cleared";
  if (input.date !== undefined) ({ at, status } = parseOccurred(input.date, input.time, tz));
  const description = input.description !== undefined ? cleanText(input.description, 200, "Deskripsi", "description") : before.description;
  const feeCategory = fee > 0 ? await getSystemCategoryId(db, from.workspaceId, "admin_fee") : null;
  if (fee > 0 && !feeCategory) throw invalid('Kategori "Biaya Admin" tidak ditemukan di workspace wallet asal.');
  const label = description ?? (kind === "regular" ? `Transfer ${from.name} → ${to.name}` : `${TRANSFER_KIND_LABEL[kind]}: ${from.name} → ${to.name}`);
  const beforeFrom = await getWalletFor(db, userId, before.fromWalletId);
  const beforeTo = await getWalletFor(db, userId, before.toWalletId);
  const affectedWs = [from.workspaceId, to.workspaceId, beforeFrom.workspaceId, beforeTo.workspaceId];

  return db.transaction(async (tx) => {
    const updated = await tx
      .update(transfers)
      .set({
        fromWalletId: fromId, toWalletId: toId, amount, feeAmount: fee, occurredAt: at, description, transferKind: kind,
        version: before.version + 1, updatedAt: new Date(),
      })
      .where(and(eq(transfers.id, transferId), eq(transfers.version, before.version)))
      .returning();
    if (updated.length === 0) throw conflict("Data sudah berubah di tempat lain. Muat ulang halaman lalu coba lagi.");

    const legs = await tx.select().from(transactions).where(eq(transactions.transferId, transferId));
    for (const leg of legs) {
      const isOut = leg.type === "transfer_out";
      const w = isOut ? from : to;
      await tx
        .update(transactions)
        .set({
          walletId: w.id, workspaceId: w.workspaceId, amount, occurredAt: at, status, description: label,
          version: leg.version + 1, updatedAt: new Date(),
        })
        .where(eq(transactions.id, leg.id));
    }

    let feeTransactionId = before.feeTransactionId;
    if (fee > 0 && feeTransactionId) {
      await tx
        .update(transactions)
        .set({
          walletId: from.id, workspaceId: from.workspaceId, categoryId: feeCategory, amount: fee, occurredAt: at, status,
          description: `Biaya admin: ${label}`, updatedAt: new Date(),
        })
        .where(eq(transactions.id, feeTransactionId));
    } else if (fee > 0) {
      const [feeRow] = await tx
        .insert(transactions)
        .values({
          workspaceId: from.workspaceId, walletId: from.id, categoryId: feeCategory, type: "expense", amount: fee,
          direction: -1, occurredAt: at, status, description: `Biaya admin: ${label}`, createdBy: userId,
        })
        .returning({ id: transactions.id });
      feeTransactionId = feeRow.id;
    } else if (feeTransactionId) {
      await tx.delete(transactions).where(eq(transactions.id, feeTransactionId));
      feeTransactionId = null;
    }
    await tx.update(transfers).set({ feeTransactionId }).where(eq(transfers.id, transferId));
    await assertOwnerLoansValid(tx, affectedWs, "Perubahan ini membuat pengembalian pinjaman melebihi pinjaman pemilik ({sisa}). Sesuaikan transfer pengembaliannya dulu.");
    const after = { ...updated[0], feeTransactionId };
    await audit(tx, { workspaceId: from.workspaceId, userId, action: "update", entityType: "transfer", entityId: transferId, before, after });
    return after;
  });
}

async function setTransferDeleted(db: DB, userId: string, transferId: string, deleted: boolean) {
  const before = await getTransferFor(db, userId, transferId, "write");
  if (!!before.deletedAt === deleted) return before;
  const stamp = deleted ? new Date() : null;
  const from = await getWalletFor(db, userId, before.fromWalletId);
  const to = await getWalletFor(db, userId, before.toWalletId);
  return db.transaction(async (tx) => {
    const [after] = await tx
      .update(transfers)
      .set({ deletedAt: stamp, version: before.version + 1, updatedAt: new Date() })
      .where(eq(transfers.id, transferId))
      .returning();
    if (before.transferKind === "owner_loan" || before.transferKind === "loan_repayment") {
      await assertOwnerLoansValid(
        tx,
        [from.workspaceId, to.workspaceId],
        deleted
          ? "Pinjaman ini sudah sebagian dikembalikan. Hapus dulu transfer pengembaliannya."
          : "Memulihkan pengembalian ini membuat total pengembalian melebihi pinjaman pemilik.",
      );
    }
    const ids = (await tx.select({ id: transactions.id }).from(transactions).where(eq(transactions.transferId, transferId))).map((r) => r.id);
    if (before.feeTransactionId) ids.push(before.feeTransactionId);
    if (ids.length) {
      await tx
        .update(transactions)
        .set({ deletedAt: stamp, version: sql`${transactions.version} + 1`, updatedAt: new Date() })
        .where(inArray(transactions.id, ids));
    }
    await audit(tx, {
      workspaceId: from.workspaceId, userId, action: deleted ? "delete" : "restore", entityType: "transfer",
      entityId: transferId, before: deleted ? before : undefined, after: deleted ? undefined : after,
    });
    return after;
  });
}

export const deleteTransfer = (db: DB, userId: string, transferId: string) => setTransferDeleted(db, userId, transferId, true);
export const restoreTransfer = (db: DB, userId: string, transferId: string) => setTransferDeleted(db, userId, transferId, false);

/* ------------------------------ Daftar & filter ------------------------------ */

export type TxFilter = {
  workspaceId?: string;
  walletId?: string;
  categoryId?: string;
  type?: "income" | "expense" | "transfer" | "adjustment" | "refund";
  from?: string;
  to?: string;
  q?: string;
  limit?: number;
};

export type TxListItem = {
  id: string;
  type: string;
  amount: number;
  direction: number;
  signed: number;
  occurredAt: Date;
  description: string | null;
  notes: string | null;
  status: string;
  walletId: string;
  walletName: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  categoryIcon: string | null;
  transferId: string | null;
  importBatchId: string | null;
  isFee: boolean;
  version: number;
};

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => "\\" + c);
}

async function buildFilter(db: DB, userId: string, f: TxFilter, deleted: boolean): Promise<SQL[] | null> {
  let wsIds = await workspaceIdsFor(db, userId);
  if (f.workspaceId) wsIds = wsIds.filter((id) => id === f.workspaceId);
  if (wsIds.length === 0) return null;
  const conds: SQL[] = [inArray(transactions.workspaceId, wsIds)];
  conds.push(deleted ? isNotNull(transactions.deletedAt) : isNull(transactions.deletedAt));
  conds.push(ne(transactions.type, "opening"));
  if (f.walletId) {
    if (!isUuid(f.walletId)) return null;
    conds.push(eq(transactions.walletId, f.walletId));
  }
  if (f.categoryId) {
    if (!isUuid(f.categoryId)) return null;
    // Kategori induk ikut menampilkan transaksi subkategorinya.
    const children = await db.select({ id: categories.id }).from(categories).where(eq(categories.parentId, f.categoryId));
    conds.push(inArray(transactions.categoryId, [f.categoryId, ...children.map((c) => c.id)]));
  }
  if (f.type === "income" || f.type === "expense" || f.type === "adjustment" || f.type === "refund") conds.push(eq(transactions.type, f.type));
  if (f.type === "transfer") conds.push(isNotNull(transactions.transferId));
  if (f.from || f.to) {
    const tz = await getUserTimezone(db, userId);
    const from = f.from || "1900-01-01";
    const to = f.to || "2199-12-31";
    if (f.from && f.to && f.to < f.from) throw invalid("Tanggal akhir tidak boleh sebelum tanggal awal.", "to");
    const range = localDateRange(from, to, tz);
    if (!range) throw invalid("Rentang tanggal tidak valid.", "from");
    conds.push(gte(transactions.occurredAt, range.start), lt(transactions.occurredAt, range.end));
  }
  if (f.q && f.q.trim()) {
    const pattern = `%${escapeLike(f.q.trim())}%`;
    conds.push(or(ilike(transactions.description, pattern), ilike(transactions.notes, pattern))!);
  }
  return conds;
}

const listColumns = {
  id: transactions.id,
  type: transactions.type,
  amount: transactions.amount,
  direction: transactions.direction,
  occurredAt: transactions.occurredAt,
  description: transactions.description,
  notes: transactions.notes,
  status: transactions.status,
  walletId: transactions.walletId,
  walletName: wallets.name,
  categoryId: transactions.categoryId,
  categoryName: categories.name,
  categoryColor: categories.color,
  categoryIcon: categories.icon,
  transferId: transactions.transferId,
  importBatchId: transactions.importBatchId,
  version: transactions.version,
  deletedAt: transactions.deletedAt,
};

async function feeIdSet(db: DB, ids: string[]) {
  if (ids.length === 0) return new Set<string>();
  const rows = await db.select({ id: transfers.feeTransactionId }).from(transfers).where(inArray(transfers.feeTransactionId, ids));
  return new Set(rows.map((r) => r.id!));
}

/** Daftar transaksi + total yang dihitung dari filter yang SAMA (AC-26). */
export async function listTransactions(db: DB, userId: string, f: TxFilter = {}) {
  const conds = await buildFilter(db, userId, f, false);
  if (!conds) return { items: [] as TxListItem[], totalIn: 0, totalOut: 0, count: 0 };
  const limit = Math.min(Math.max(f.limit ?? 500, 1), 2000);
  const rows = await db
    .select(listColumns)
    .from(transactions)
    .innerJoin(wallets, eq(wallets.id, transactions.walletId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(...conds))
    .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
    .limit(limit);
  const [totals] = await db
    .select({
      totalIn: sql<string>`coalesce(sum(case when ${transactions.direction} = 1 then ${transactions.amount} else 0 end), 0)`,
      totalOut: sql<string>`coalesce(sum(case when ${transactions.direction} = -1 then ${transactions.amount} else 0 end), 0)`,
      count: sql<string>`count(*)`,
    })
    .from(transactions)
    .where(and(...conds));
  const fees = await feeIdSet(db, rows.map((r) => r.id));
  return {
    items: rows.map((r) => ({ ...r, signed: r.amount * r.direction, isFee: fees.has(r.id) })) as TxListItem[],
    totalIn: Number(totals.totalIn),
    totalOut: Number(totals.totalOut),
    count: Number(totals.count),
  };
}

/** Isi Sampah: transaksi terhapus ≤ 30 hari. Transfer tampil satu baris saja. */
export async function listTrash(db: DB, userId: string) {
  const conds = await buildFilter(db, userId, {}, true);
  if (!conds) return [];
  const cutoff = new Date(Date.now() - TRASH_DAYS * 24 * 60 * 60 * 1000);
  conds.push(gte(transactions.deletedAt, cutoff));
  conds.push(ne(transactions.type, "transfer_in"));
  const rows = await db
    .select(listColumns)
    .from(transactions)
    .innerJoin(wallets, eq(wallets.id, transactions.walletId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(...conds))
    .orderBy(desc(transactions.deletedAt));
  const fees = await feeIdSet(db, rows.map((r) => r.id));
  return rows.filter((r) => !fees.has(r.id)).map((r) => ({ ...r, signed: r.amount * r.direction, isFee: false }));
}

/** Detail satu transaksi untuk halaman edit. */
export async function getTransactionDetail(db: DB, userId: string, txId: string) {
  const t = await getTransactionFor(db, userId, txId);
  const transfer = t.transferId ? await getTransferFor(db, userId, t.transferId) : null;
  const feeOf = await isFeeTransaction(db, txId);
  const category = t.categoryId ? await getCategoryFor(db, userId, t.categoryId).catch(() => null) : null;
  const debt = await debtOfPayment(db, txId);
  const refunds = t.type === "income" || t.type === "expense" ? await listRefundsOf(db, userId, txId) : null;
  return { tx: t, transfer, feeOfTransferId: feeOf, category, debtId: debt?.id ?? null, refunds };
}

export { listMemberships };
