"use server";
/**
 * Server Actions: jembatan antara form di browser dan logika di src/server.
 * Setiap aksi WAJIB memanggil requireUser() dulu, lalu meneruskan user.id ke
 * fungsi server (yang mengecek kepemilikan data).
 */
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { eq } from "drizzle-orm";
import { user as userTable } from "@/db/schema";
import { isValidTimeZone } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import {
  createCategory, deleteCategory, deleteRule, mergeCategory, setCategoryArchived, updateCategory,
} from "@/server/categories";
import { AppError } from "@/server/errors";
import { commitImport, findReceiptDuplicate, previewImport, revertImport, type CommitRow, type PreviewResult } from "@/server/imports";
import type { ColumnMapping } from "@/lib/import-parse";
import { notesWithReference, type BankId } from "@/lib/bank-source";
import { parseRupiah } from "@/lib/money";
import {
  createAdjustment, createRefund, createTransaction, createTransfer, deleteTransaction, restoreTransaction, updateTransaction,
  updateTransfer,
} from "@/server/transactions";
import { createDebt, deleteDebt, payDebt, updateDebt } from "@/server/debts";
import { createBusinessWorkspace, renameWorkspace } from "@/server/workspaces";
import { createWallet, deleteWallet, setWalletArchived, updateWallet } from "@/server/wallets";
import { WALLET_TYPES } from "@/db/schema";

export type ActionResult = { ok?: boolean; error?: string; field?: string; message?: string; duplicate?: "reference" | "similar" };

async function run(fn: () => Promise<void | ActionResult>): Promise<ActionResult> {
  try {
    const r = await fn();
    return r ?? { ok: true };
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof AppError) return { error: err.message, field: err.field };
    if (err && typeof err === "object" && "issues" in err) return { error: "Isian form tidak lengkap atau tidak valid." };
    console.error(err);
    return { error: "Terjadi kesalahan di server. Coba lagi." };
  }
}

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : undefined;
};

function refreshAll() {
  revalidatePath("/", "layout");
}

/* ------------------------------- Transaksi ------------------------------- */

export async function saveTransactionAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const mode = str(fd, "mode");
  const id = str(fd, "id");
  const transferId = str(fd, "transferId");
  const version = Number(str(fd, "version") ?? 0);
  const reference = str(fd, "referenceNo")?.trim();
  const rawNotes = str(fd, "notes");
  const result = await run(async () => {
    if (mode === "transfer") {
      const input = {
        fromWalletId: str(fd, "fromWalletId") ?? "",
        toWalletId: str(fd, "toWalletId") ?? "",
        amount: str(fd, "amount"),
        fee: str(fd, "fee"),
        kind: str(fd, "kind") || "regular",
        date: str(fd, "date") ?? "",
        time: str(fd, "time"),
        description: str(fd, "description"),
      };
      if (!input.fromWalletId) throw new AppError("VALIDATION", "Pilih wallet asal.", "fromWalletId");
      if (!input.toWalletId) throw new AppError("VALIDATION", "Pilih wallet tujuan.", "toWalletId");
      if (transferId) await updateTransfer(db, user.id, transferId, { ...input, expectedVersion: version });
      else await createTransfer(db, user.id, { ...input, idempotencyKey: str(fd, "idempotencyKey") });
      return;
    }
    if (mode !== "income" && mode !== "expense") throw new AppError("VALIDATION", "Jenis transaksi tidak valid.");
    const walletId = str(fd, "walletId") ?? "";
    if (!walletId) throw new AppError("VALIDATION", "Pilih wallet.", "walletId");
    const base = {
      walletId,
      amount: str(fd, "amount"),
      categoryId: str(fd, "categoryId") ?? "",
      date: str(fd, "date") ?? "",
      time: str(fd, "time"),
      description: str(fd, "description"),
      // Catatan yang dikosongkan tetap dikirim sebagai "" supaya catatan lama ikut terhapus saat edit.
      notes: notesWithReference(rawNotes?.trim() || null, reference || null) ?? rawNotes,
    };
    if (!id && fd.has("receipt")) {
      const amount = parseRupiah(base.amount);
      const dup = amount.ok
        ? await findReceiptDuplicate(db, user.id, {
            walletId, date: base.date, amount: amount.value, type: mode, reference, idempotencyKey: str(fd, "idempotencyKey"),
          })
        : null;
      if (dup?.kind === "reference") {
        return { duplicate: dup.kind, error: `Bukti ini sudah tercatat sebagai "${dup.description}" di wallet ini, jadi tidak disimpan lagi.` };
      }
      if (dup && !fd.has("allowSimilar")) {
        return { duplicate: dup.kind, error: `Mungkin sudah tercatat: ada "${dup.description}" dengan tanggal dan nominal yang sama di wallet ini.` };
      }
    }
    if (id) await updateTransaction(db, user.id, id, { ...base, expectedVersion: version });
    else await createTransaction(db, user.id, { ...base, type: mode, idempotencyKey: str(fd, "idempotencyKey") });
  });
  if (result.error) return result;
  refreshAll();
  redirect(str(fd, "returnTo") || "/transaksi?pesan=tersimpan");
}

export async function deleteTransactionAction(id: string): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await deleteTransaction(db, user.id, id);
  });
  if (!r.error) refreshAll();
  return r;
}

export async function restoreTransactionAction(id: string): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await restoreTransaction(db, user.id, id);
  });
  if (!r.error) refreshAll();
  return r;
}

/* --------------------------------- Wallet --------------------------------- */

function walletFields(fd: FormData) {
  const t = str(fd, "walletType");
  return {
    name: str(fd, "name") ?? "",
    walletType: (WALLET_TYPES as readonly string[]).includes(t ?? "") ? (t as (typeof WALLET_TYPES)[number]) : "other",
    openingBalance: str(fd, "openingBalance") ?? "",
    openingDate: str(fd, "openingDate") ?? "",
    includeInTotal: fd.get("includeInTotal") === "on",
    color: str(fd, "color"),
    notes: str(fd, "notes") ?? "",
  };
}

export async function saveWalletAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const id = str(fd, "id");
  let newId = id;
  const r = await run(async () => {
    if (id) await updateWallet(db, user.id, id, walletFields(fd));
    else newId = (await createWallet(db, user.id, { workspaceId: str(fd, "workspaceId") ?? "", ...walletFields(fd) })).id;
  });
  if (r.error) return r;
  refreshAll();
  redirect(`/wallet/${newId}`);
}

export async function archiveWalletAction(id: string, archived: boolean): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await setWalletArchived(db, user.id, id, archived);
  });
  if (!r.error) refreshAll();
  return r;
}

export async function deleteWalletAction(id: string): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await deleteWallet(db, user.id, id);
  });
  if (r.error) return r;
  refreshAll();
  redirect("/wallet");
}

export async function adjustWalletAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await createAdjustment(db, user.id, {
      walletId: str(fd, "walletId") ?? "",
      actualBalance: str(fd, "actualBalance") ?? "",
      reason: str(fd, "reason") ?? "",
    });
    return { ok: true, message: "Saldo disesuaikan." };
  });
  if (!r.error) refreshAll();
  return r;
}

/* -------------------------------- Kategori -------------------------------- */

export async function saveCategoryAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const id = str(fd, "id");
  const r = await run(async () => {
    const kind = str(fd, "kind") === "income" ? "income" : "expense";
    if (id) {
      await updateCategory(db, user.id, id, { name: str(fd, "name"), kind, color: str(fd, "color"), reportGroup: str(fd, "reportGroup") || undefined });
      return { ok: true, message: "Kategori diperbarui." };
    }
    await createCategory(db, user.id, {
      workspaceId: str(fd, "workspaceId") ?? "",
      name: str(fd, "name") ?? "",
      kind,
      parentId: str(fd, "parentId") || null,
      color: str(fd, "color"),
      reportGroup: str(fd, "reportGroup") || null,
    });
    return { ok: true, message: "Kategori ditambahkan." };
  });
  if (!r.error) refreshAll();
  return r;
}

export async function archiveCategoryAction(id: string, archived: boolean): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await setCategoryArchived(db, user.id, id, archived);
  });
  if (!r.error) refreshAll();
  return r;
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await deleteCategory(db, user.id, id);
  });
  if (!r.error) refreshAll();
  return r;
}

export async function mergeCategoryAction(sourceId: string, targetId: string): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    const { moved } = await mergeCategory(db, user.id, sourceId, targetId);
    return { ok: true, message: `${moved} transaksi dipindahkan.` };
  });
  if (!r.error) refreshAll();
  return r;
}

export async function deleteRuleAction(id: string): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await deleteRule(db, user.id, id);
  });
  if (!r.error) refreshAll();
  return r;
}

/* ---------------------------------- Impor ---------------------------------- */

export async function previewImportAction(
  walletId: string,
  text: string,
  mapping?: ColumnMapping,
  bank?: BankId,
): Promise<{ data?: PreviewResult; error?: string }> {
  const { user, db } = await requireUser();
  try {
    return { data: await previewImport(db, user.id, { walletId, text, mapping, bank }) };
  } catch (err) {
    if (err instanceof AppError) return { error: err.message };
    console.error(err);
    return { error: "Gagal membaca file. Pastikan formatnya CSV." };
  }
}

export async function commitImportAction(input: {
  walletId: string;
  fileName: string;
  rows: CommitRow[];
  learnRules?: Array<{ keyword: string; categoryId: string }>;
  idempotencyKey?: string;
}): Promise<ActionResult & { batchId?: string }> {
  const { user, db } = await requireUser();
  let batchId: string | undefined;
  const r = await run(async () => {
    batchId = (await commitImport(db, user.id, input)).id;
  });
  if (!r.error) refreshAll();
  return { ...r, batchId };
}

export async function revertImportAction(batchId: string): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await revertImport(db, user.id, batchId);
  });
  if (!r.error) refreshAll();
  return r;
}

/* ------------------------------- Pengaturan ------------------------------- */

export async function updateProfileAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    const name = (str(fd, "name") ?? "").trim();
    const timezone = str(fd, "timezone") ?? "Asia/Jakarta";
    if (!name) throw new AppError("VALIDATION", "Nama wajib diisi.", "name");
    if (name.length > 80) throw new AppError("VALIDATION", "Nama maksimal 80 karakter.", "name");
    if (!isValidTimeZone(timezone)) throw new AppError("VALIDATION", "Zona waktu tidak dikenal.", "timezone");
    await db.update(userTable).set({ name, timezone, updatedAt: new Date() }).where(eq(userTable.id, user.id));
    return { ok: true, message: "Profil disimpan." };
  });
  if (!r.error) refreshAll();
  return r;
}

/* ------------------------------- Refund (F.7) ------------------------------- */

export async function refundAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const originalId = str(fd, "originalId") ?? "";
  const r = await run(async () => {
    await createRefund(db, user.id, {
      originalId,
      amount: str(fd, "amount"),
      walletId: str(fd, "walletId") || undefined,
      date: str(fd, "date") ?? "",
      time: str(fd, "time"),
      description: str(fd, "description"),
      idempotencyKey: str(fd, "idempotencyKey"),
    });
  });
  if (r.error) return r;
  refreshAll();
  redirect(`/transaksi/${originalId}?pesan=refund`);
}

/* ------------------------------ Workspace Usaha ------------------------------ */

export async function createBusinessAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  let id = "";
  const r = await run(async () => {
    id = (await createBusinessWorkspace(db, user.id, { name: str(fd, "name") })).id;
  });
  if (r.error) return r;
  refreshAll();
  redirect(`/usaha/${id}?pesan=baru`);
}

export async function renameWorkspaceAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await renameWorkspace(db, user.id, str(fd, "workspaceId") ?? "", { name: str(fd, "name") });
    return { ok: true, message: "Nama disimpan." };
  });
  if (!r.error) refreshAll();
  return r;
}

/* ------------------------------ Hutang piutang ------------------------------ */

export async function saveDebtAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const id = str(fd, "id");
  let newId = id;
  const r = await run(async () => {
    const fields = {
      contactName: str(fd, "contactName") ?? "",
      amount: str(fd, "amount"),
      description: str(fd, "description"),
      issuedOn: str(fd, "issuedOn") ?? "",
      dueOn: str(fd, "dueOn") ?? "",
    };
    if (id) await updateDebt(db, user.id, id, { ...fields, expectedVersion: Number(str(fd, "version") ?? 0) });
    else {
      const kind = str(fd, "kind") === "payable" ? "payable" : "receivable";
      newId = (await createDebt(db, user.id, { workspaceId: str(fd, "workspaceId") ?? "", kind, ...fields })).id;
    }
  });
  if (r.error) return r;
  refreshAll();
  redirect(`/hutang/${newId}?pesan=tersimpan`);
}

export async function payDebtAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const debtId = str(fd, "debtId") ?? "";
  const r = await run(async () => {
    await payDebt(db, user.id, {
      debtId,
      walletId: str(fd, "walletId") ?? "",
      categoryId: str(fd, "categoryId") ?? "",
      amount: str(fd, "amount"),
      date: str(fd, "date") ?? "",
      time: str(fd, "time"),
      idempotencyKey: str(fd, "idempotencyKey"),
    });
  });
  if (r.error) return r;
  refreshAll();
  redirect(`/hutang/${debtId}?pesan=dibayar`);
}

export async function deleteDebtAction(id: string): Promise<ActionResult> {
  const { user, db } = await requireUser();
  const r = await run(async () => {
    await deleteDebt(db, user.id, id);
  });
  if (!r.error) refreshAll();
  return r;
}
