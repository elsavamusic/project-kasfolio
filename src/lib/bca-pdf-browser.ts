"use client";
/**
 * Pembaca PDF e-Statement BCA 100% di sisi browser (client-side) memakai `unpdf`.
 * File rekening nasabah TIDAK pernah di-upload ke server.
 */
import {
  parseBcaPositionedPages,
  validateBcaStatementDocument,
  type BcaParseResult,
  type PdfTextItem,
} from "./bca-statement";

export type BcaPdfReadOutcome =
  | { ok: true; data: BcaParseResult }
  | { ok: false; needsPassword: true; message: string }
  | { ok: false; needsPassword: false; message: string };

export async function readBcaPdfInBrowser(file: File, password?: string): Promise<BcaPdfReadOutcome> {
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    // Validasi header biner PDF (%PDF-) agar file palsu yang hanya diganti ekstensi langsung ditolak
    const magic = String.fromCharCode(...bytes.slice(0, 5));
    if (magic !== "%PDF-") {
      return {
        ok: false,
        needsPassword: false,
        message: "File ini bukan dokumen PDF yang valid. Pastikan kamu mengupload file e-Statement .pdf asli dari BCA.",
      };
    }

    const { getDocumentProxy } = await import("unpdf");
    const doc = await getDocumentProxy(bytes, password ? { password } : undefined);

    const pages: PdfTextItem[][] = [];
    let hasTableHeader = false;
    const firstPageLines: string[] = [];

    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const items: PdfTextItem[] = [];
      let pageText = "";
      for (const raw of content.items) {
        if ("str" in raw && typeof raw.str === "string" && Array.isArray(raw.transform)) {
          items.push({
            str: raw.str,
            x: Number(raw.transform[4] ?? 0),
            y: Number(raw.transform[5] ?? 0),
          });
          pageText += " " + raw.str;
          if (p === 1 && raw.str.trim()) firstPageLines.push(raw.str.trim());
        }
      }
      const upper = pageText.toUpperCase();
      if (upper.includes("TANGGAL") && upper.includes("KETERANGAN") && upper.includes("MUTASI")) {
        hasTableHeader = true;
      }
      pages.push(items);
    }

    const check = validateBcaStatementDocument(firstPageLines, hasTableHeader);
    if (!check.ok) {
      return { ok: false, needsPassword: false, message: check.reason };
    }

    const result = parseBcaPositionedPages(pages);
    if (result.transactions.length === 0) {
      return {
        ok: false,
        needsPassword: false,
        message:
          "Tidak ditemukan baris transaksi BCA di PDF ini. Pastikan file adalah e-Statement PDF resmi dari myBCA / KlikBCA (bukan foto/scan).",
      };
    }
    if (result.checksum.available && !result.checksum.matched) {
      return {
        ok: false,
        needsPassword: false,
        message:
          "Format mutasi PDF ini tidak cocok dengan ringkasan saldo BCA (terdeteksi selisih jumlah/nominal). Pastikan file e-Statement lengkap & tidak terpotong.",
      };
    }
    return { ok: true, data: result };
  } catch (err) {
    const e = err as { name?: string; code?: number; message?: string };
    const msg = String(e?.message ?? "");
    if (e?.name === "PasswordException" || /password/i.test(msg)) {
      return {
        ok: false,
        needsPassword: true,
        message: password
          ? "Password PDF salah. Untuk e-Statement email BCA biasanya format DDMMYYYY (tanggal lahir)."
          : "File PDF ini terkunci password. Masukkan password PDF (biasanya DDMMYYYY tanggal lahir).",
      };
    }
    return {
      ok: false,
      needsPassword: false,
      message: "Gagal membaca file PDF. Pastikan file tidak rusak dan merupakan e-Statement BCA.",
    };
  }
}
