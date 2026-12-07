/**
 * Hutang piutang (Blueprint F.9).
 *
 * - Piutang (receivable): orang lain berhutang ke kita. Hutang (payable): kita berhutang.
 * - Mencatat hutang/piutang TIDAK mengubah saldo wallet (belum ada uang berpindah).
 * - Pembayaran = 1 transaksi nyata (piutang dibayar → pemasukan, bayar hutang → pengeluaran)
 *   + 1 baris debt_payments. Keduanya dibuat dalam satu transaksi database.
 * - Sisa = nominal − Σ pembayaran yang transaksinya masih aktif. Status dihitung otomatis.
 */
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { contacts, debtPayments, debts, transactions, wallets } from "@/db/schema";
import { parseIsoDate, toLocalDateString } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";
import { assertWorkspace, getWalletFor, isUuid, workspaceIdsFor } from "./access";
import { audit } from "./audit";
import { conflict, invalid, isUniqueViolation, notFound } from "./errors";
import {
  assertCategoryUsable, assertWalletActive, cleanKey, cleanText, debtPaidTotal, findByIdempotency, parseAmount, parseOccurred,
} from "./transactions";
import { getUserTimezone } from "./wallets";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export type DebtKind = "receivable" | "payable";
export type DebtStatus = "open" | "partial" | "paid";

export const DEBT_STATUS_LABEL: Record<DebtStatus, string> = { open: "Belum dibayar", partial: "Sebagian", paid: "Lunas" };

function cleanContactName(raw: unknown): string {
  if (typeof raw !== "string") throw invalid("Nama kontak wajib diisi.", "contactName");
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) throw invalid("Nama kontak wajib diisi.", "contactName");
  if (name.length > 80) throw invalid("Nama kontak maksimal 80 karakter.", "contactName");
  return name;
}

function parseDate(raw: unknown, field: string, label: string, required: boolean): string | null {
  if (raw === undefined || raw === null || raw === "") {
    if (required) throw invalid(`${label} wajib diisi.`, field);
    return null;
  }
  if (typeof raw !== "string" || !parseIsoDate(raw)) throw invalid(`${label} tidak valid.`, field);
  return raw;
}

/** Cari kontak dengan nama sama (tidak peka huruf besar/kecil), atau buat baru (F2-112). */
async function findOrCreateContact(tx: Tx, workspaceId: string, name: string) {
  const [found] = await tx
    .select()
    .from(contacts)
    .where(and(eq(contacts.workspaceId, workspaceId), sql`lower(${contacts.name}) = lower(${name})`));
  if (found) return found;
  const [created] = await tx.insert(contacts).values({ workspaceId, name }).returning();
  return created;
}

export type DebtInput = {
  workspaceId: string;
  kind: DebtKind;
  contactName: string;
  amount: unknown;
  description?: string;
  issuedOn: string;
  dueOn?: string;
};

export async function createDebt(db: DB, userId: string, input: DebtInput) {
  await assertWorkspace(db, userId, input.workspaceId, "write");
  if (input.kind !== "receivable" && input.kind !== "payable") throw invalid("Pilih hutang atau piutang.", "kind");
  const contactName = cleanContactName(input.contactName);
  const amount = parseAmount(input.amount);
  const issuedOn = parseDate(input.issuedOn, "issuedOn", "Tanggal", true)!;
  const dueOn = parseDate(input.dueOn, "dueOn", "Jatuh tempo", false);
  if (dueOn && dueOn < issuedOn) throw invalid("Jatuh tempo tidak boleh sebelum tanggal hutang.", "dueOn");
  const description = cleanText(input.description, 200, "Keterangan", "description");
  try {
    return await db.transaction(async (tx) => {
      const contact = await findOrCreateContact(tx, input.workspaceId, contactName);
      const [d] = await tx
        .insert(debts)
        .values({ workspaceId: input.workspaceId, contactId: contact.id, kind: input.kind, amount, description, issuedOn, dueOn, createdBy: userId })
        .returning();
      await audit(tx, { workspaceId: d.workspaceId, userId, action: "create", entityType: "debt", entityId: d.id, after: { ...d, contactName: contact.name } });
      return d;
    });
  } catch (err) {
    // Dua permintaan bersamaan membuat kontak yang sama: ulangi sekali.
    if (isUniqueViolation(err)) return createDebt(db, userId, input);
    throw err;
  }
}

/** Ambil hutang hanya jika user anggota workspace-nya (AC-05). */
async function getDebtFor(db: DB, userId: string, debtId: string, perm: "read" | "write" = "read") {
  if (!isUuid(debtId)) throw notFound("Hutang/piutang");
  const ids = await workspaceIdsFor(db, userId);
  if (ids.length === 0) throw notFound("Hutang/piutang");
  const [d] = await db.select().from(debts).where(and(eq(debts.id, debtId), inArray(debts.workspaceId, ids)));
  if (!d || d.deletedAt) throw notFound("Hutang/piutang");
  await assertWorkspace(db, userId, d.workspaceId, perm);
  return d;
}

function statusOf(amount: number, paid: number): DebtStatus {
  if (paid <= 0) return "open";
  if (paid >= amount) return "paid";
  return "partial";
}

export type DebtSummary = typeof debts.$inferSelect & {
  contactName: string;
  paid: number;
  remaining: number;
  status: DebtStatus;
  overdue: boolean;
};

async function summarize(db: DB, rows: Array<typeof debts.$inferSelect & { contactName: string }>, today: string): Promise<DebtSummary[]> {
  if (rows.length === 0) return [];
  const paidRows = await db
    .select({ debtId: debtPayments.debtId, paid: sql<string>`coalesce(sum(${transactions.amount}), 0)` })
    .from(debtPayments)
    .innerJoin(transactions, eq(transactions.id, debtPayments.transactionId))
    .where(and(inArray(debtPayments.debtId, rows.map((r) => r.id)), isNull(transactions.deletedAt)))
    .groupBy(debtPayments.debtId);
  const paidMap = new Map(paidRows.map((p) => [p.debtId, Number(p.paid)]));
  return rows.map((r) => {
    const paid = paidMap.get(r.id) ?? 0;
    const status = statusOf(r.amount, paid);
    return { ...r, paid, remaining: r.amount - paid, status, overdue: status !== "paid" && !!r.dueOn && r.dueOn < today };
  });
}

/** Daftar hutang piutang (semua workspace user, atau satu workspace). */
export async function listDebts(db: DB, userId: string, opts: { workspaceId?: string; kind?: DebtKind; includePaid?: boolean } = {}) {
  let ids = await workspaceIdsFor(db, userId);
  if (opts.workspaceId) ids = ids.filter((i) => i === opts.workspaceId);
  if (ids.length === 0) return [];
  const conds = [inArray(debts.workspaceId, ids), isNull(debts.deletedAt)];
  if (opts.kind) conds.push(eq(debts.kind, opts.kind));
  const rows = await db
    .select({ debt: debts, contactName: contacts.name })
    .from(debts)
    .innerJoin(contacts, eq(contacts.id, debts.contactId))
    .where(and(...conds))
    .orderBy(desc(debts.issuedOn), desc(debts.createdAt));
  const tz = await getUserTimezone(db, userId);
  const list = await summarize(db, rows.map((r) => ({ ...r.debt, contactName: r.contactName })), toLocalDateString(new Date(), tz));
  return opts.includePaid === false ? list.filter((d) => d.status !== "paid") : list;
}

/** Total sisa piutang dan hutang yang belum lunas (untuk ringkasan usaha, F2-087). */
export async function outstandingTotals(db: DB, userId: string, workspaceId?: string) {
  const list = await listDebts(db, userId, { workspaceId });
  const open = list.filter((d) => d.status !== "paid");
  const receivable = open.filter((d) => d.kind === "receivable");
  const payable = open.filter((d) => d.kind === "payable");
  return {
    receivable: receivable.reduce((s, d) => s + d.remaining, 0),
    receivableCount: receivable.length,
    payable: payable.reduce((s, d) => s + d.remaining, 0),
    payableCount: payable.length,
  };
}

export async function getDebtDetail(db: DB, userId: string, debtId: string) {
  const d = await getDebtFor(db, userId, debtId);
  const [c] = await db.select().from(contacts).where(eq(contacts.id, d.contactId));
  const tz = await getUserTimezone(db, userId);
  const [summary] = await summarize(db, [{ ...d, contactName: c.name }], toLocalDateString(new Date(), tz));
  const payments = await db
    .select({
      transactionId: transactions.id, amount: transactions.amount, occurredAt: transactions.occurredAt,
      walletName: wallets.name, deletedAt: transactions.deletedAt,
    })
    .from(debtPayments)
    .innerJoin(transactions, eq(transactions.id, debtPayments.transactionId))
    .innerJoin(wallets, eq(wallets.id, transactions.walletId))
    .where(and(eq(debtPayments.debtId, d.id), isNull(transactions.deletedAt)))
    .orderBy(desc(transactions.occurredAt));
  return { debt: summary, payments };
}

export type DebtPaymentInput = {
  debtId: string;
  walletId: string;
  categoryId: string;
  amount: unknown;
  date: string;
  time?: string;
  idempotencyKey?: string;
};

/** Catat pembayaran: transaksi nyata di wallet + tautan ke hutangnya (AC-52, AC-53). */
export async function payDebt(db: DB, userId: string, input: DebtPaymentInput) {
  const key = cleanKey(input.idempotencyKey);
  if (key) {
    const existing = await findByIdempotency(db, userId, key);
    if (existing) return existing; // Klik ganda: 1 pembayaran saja (F2-116).
  }
  const debt = await getDebtFor(db, userId, input.debtId, "write");
  const amount = parseAmount(input.amount);
  if (!input.walletId) throw invalid("Pilih wallet.", "walletId");
  const wallet = await getWalletFor(db, userId, input.walletId, "write");
  if (wallet.workspaceId !== debt.workspaceId) throw invalid("Wallet harus dari workspace yang sama dengan hutang/piutang ini.", "walletId");
  assertWalletActive(wallet);
  const type = debt.kind === "receivable" ? "income" : "expense";
  await assertCategoryUsable(db, debt.workspaceId, input.categoryId, type);
  const tz = await getUserTimezone(db, userId);
  const { at, status } = parseOccurred(input.date, input.time, tz);
  const [contact] = await db.select().from(contacts).where(eq(contacts.id, debt.contactId));

  try {
    return await db.transaction(async (tx) => {
      // Kunci baris hutang supaya 2 pembayaran bersamaan tidak melebihi sisa.
      await tx.select({ id: debts.id }).from(debts).where(eq(debts.id, debt.id)).for("update");
      const paid = await debtPaidTotal(tx, debt.id);
      if (paid + amount > debt.amount) {
        throw invalid(`Pembayaran melebihi sisa ${debt.kind === "receivable" ? "piutang" : "hutang"} (sisa ${formatRupiah(debt.amount - paid)}).`, "amount");
      }
      const [row] = await tx
        .insert(transactions)
        .values({
          workspaceId: debt.workspaceId, walletId: wallet.id, categoryId: input.categoryId, type, amount,
          direction: type === "income" ? 1 : -1, occurredAt: at, status,
          description: debt.kind === "receivable" ? `Terima piutang: ${contact.name}` : `Bayar hutang: ${contact.name}`,
          notes: debt.description, idempotencyKey: key, createdBy: userId,
        })
        .returning();
      await tx.insert(debtPayments).values({ debtId: debt.id, transactionId: row.id });
      await audit(tx, { workspaceId: debt.workspaceId, userId, action: "create", entityType: "debt_payment", entityId: row.id, after: { debtId: debt.id, transaction: row } });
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

export type DebtUpdateInput = {
  expectedVersion: number;
  contactName?: string;
  amount?: unknown;
  description?: string;
  issuedOn?: string;
  dueOn?: string;
};

export async function updateDebt(db: DB, userId: string, debtId: string, input: DebtUpdateInput) {
  const before = await getDebtFor(db, userId, debtId, "write");
  if (input.expectedVersion !== before.version) throw conflict("Data sudah berubah di tempat lain. Muat ulang halaman lalu coba lagi.");
  const amount = input.amount !== undefined ? parseAmount(input.amount) : before.amount;
  const paid = await debtPaidTotal(db, before.id);
  if (amount < paid) throw invalid(`Nominal tidak boleh lebih kecil dari yang sudah dibayar (${formatRupiah(paid)}).`, "amount");
  const issuedOn = input.issuedOn !== undefined ? parseDate(input.issuedOn, "issuedOn", "Tanggal", true)! : before.issuedOn;
  const dueOn = input.dueOn !== undefined ? parseDate(input.dueOn, "dueOn", "Jatuh tempo", false) : before.dueOn;
  if (dueOn && dueOn < issuedOn) throw invalid("Jatuh tempo tidak boleh sebelum tanggal hutang.", "dueOn");
  const description = input.description !== undefined ? cleanText(input.description, 200, "Keterangan", "description") : before.description;
  const contactName = input.contactName !== undefined ? cleanContactName(input.contactName) : null;
  return db.transaction(async (tx) => {
    const contactId = contactName ? (await findOrCreateContact(tx, before.workspaceId, contactName)).id : before.contactId;
    const updated = await tx
      .update(debts)
      .set({ amount, issuedOn, dueOn, description, contactId, version: before.version + 1, updatedAt: new Date() })
      .where(and(eq(debts.id, debtId), eq(debts.version, before.version)))
      .returning();
    if (updated.length === 0) throw conflict("Data sudah berubah di tempat lain. Muat ulang halaman lalu coba lagi.");
    await audit(tx, { workspaceId: before.workspaceId, userId, action: "update", entityType: "debt", entityId: debtId, before, after: updated[0] });
    return updated[0];
  });
}

/** Hapus hutang/piutang (soft delete). Ditolak kalau sudah ada pembayaran aktif (F2-111). */
export async function deleteDebt(db: DB, userId: string, debtId: string) {
  const before = await getDebtFor(db, userId, debtId, "write");
  if ((await debtPaidTotal(db, before.id)) > 0) {
    throw conflict("Sudah ada pembayaran untuk catatan ini. Hapus dulu transaksi pembayarannya, atau biarkan sebagai riwayat.");
  }
  await db.transaction(async (tx) => {
    await tx.update(debts).set({ deletedAt: new Date(), version: before.version + 1, updatedAt: new Date() }).where(eq(debts.id, debtId));
    await audit(tx, { workspaceId: before.workspaceId, userId, action: "delete", entityType: "debt", entityId: debtId, before });
  });
}
