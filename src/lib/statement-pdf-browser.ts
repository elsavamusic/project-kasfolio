"use client";
/**
 * Pintu masuk pembacaan PDF mutasi: kenali banknya, lalu serahkan ke pembaca bank itu.
 * Pembaca BCA dipakai apa adanya. File tidak pernah dikirim ke server.
 */
import { detectBcaChannel, detectStatementBank, type BankId } from "./bank-source";
import { readBcaPdfInBrowser } from "./bca-pdf-browser";
import { OTHER_BANK_SIGNATURES, validateBcaStatementDocument } from "./bca-statement";
import { parseSeabankPages, type StatementItem, type StatementResult } from "./seabank-statement";

export type StatementReadOutcome =
  | { ok: true; data: StatementResult }
  | { ok: false; reason: "password" | "unknown_bank" | "error"; message: string };

const fail = (message: string): StatementReadOutcome => ({ ok: false, reason: "error", message });

export async function readStatementPdfInBrowser(file: File, password?: string, chosenBank?: BankId): Promise<StatementReadOutcome> {
  const pages: StatementItem[][] = [];
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") {
      return fail("File ini bukan PDF yang valid. Upload file PDF asli dari aplikasi bank.");
    }
    const { getDocumentProxy } = await import("unpdf");
    const doc = await getDocumentProxy(bytes, password ? { password } : undefined);
    for (let p = 1; p <= doc.numPages; p++) {
      const { items } = await (await doc.getPage(p)).getTextContent();
      const page: StatementItem[] = [];
      for (const raw of items) {
        if ("str" in raw && Array.isArray(raw.transform)) {
          page.push({ str: raw.str, x: Number(raw.transform[4] ?? 0), y: Number(raw.transform[5] ?? 0), w: Number(raw.width ?? 0) });
        }
      }
      pages.push(page);
    }
  } catch (err) {
    const e = err as { name?: string; message?: string };
    if (e?.name === "PasswordException" || /password/i.test(String(e?.message ?? ""))) {
      return {
        ok: false,
        reason: "password",
        message: password
          ? "Password PDF salah. Coba lagi dengan password dari bank."
          : "File PDF ini terkunci password. Masukkan password PDF dari bank (di BCA biasanya tanggal lahir DDMMYYYY).",
      };
    }
    return fail("Gagal membaca file PDF. Pastikan file tidak rusak, lalu coba upload lagi.");
  }

  const firstPage = (pages[0] ?? []).map((i) => i.str.trim()).filter(Boolean);
  if (pages.every((p) => p.every((i) => !i.str.trim()))) {
    return fail("PDF ini tidak berisi teks, kemungkinan hasil scan atau foto. Unduh PDF mutasi asli dari aplikasi bank.");
  }

  const header = firstPage.join(" ");
  let bank = chosenBank ?? detectStatementBank(header);
  if (!bank) {
    const hasBcaTable = pages.some((p) => {
      const t = p.map((i) => i.str).join(" ").toUpperCase();
      return t.includes("TANGGAL") && t.includes("KETERANGAN") && t.includes("MUTASI");
    });
    if (validateBcaStatementDocument(firstPage, hasBcaTable).ok) bank = "bca";
  }
  if (!bank) {
    const other = OTHER_BANK_SIGNATURES.find((b) => b.name !== "SeaBank" && b.re.test(header));
    if (other) return fail(`File ini terdeteksi dari ${other.name}. Mutasi PDF baru mendukung BCA dan SeaBank. Untuk bank lain, pakai tab Bulk CSV / Excel.`);
    return { ok: false, reason: "unknown_bank", message: "Bank di file ini belum dikenali. Pilih banknya supaya file bisa dibaca." };
  }

  if (bank === "bca") {
    const res = await readBcaPdfInBrowser(file, password);
    if (!res.ok) return { ok: false, reason: res.needsPassword ? "password" : "error", message: res.message };
    return { ok: true, data: { ...res.data, source: { bank: "bca", channel: detectBcaChannel(header) ?? "e-Statement PDF" } } };
  }

  const data = parseSeabankPages(pages);
  if (data.transactions.length === 0) {
    return fail("Tidak ada transaksi SeaBank yang terbaca. Pakai PDF Rekening Koran dari aplikasi SeaBank, yang berisi kolom Tanggal, Transaksi, Keluar, Masuk, dan Saldo Akhir.");
  }
  return { ok: true, data };
}
