"use client";
/**
 * Pembaca PDF e-Statement BCA 100% di sisi browser (client-side) memakai `unpdf`.
 * File rekening nasabah TIDAK pernah di-upload ke server.
 */
import { parseBcaPositionedPages, type BcaParseResult, type PdfTextItem } from "./bca-statement";

export type BcaPdfReadOutcome =
  | { ok: true; data: BcaParseResult }
  | { ok: false; needsPassword: true; message: string }
  | { ok: false; needsPassword: false; message: string };

export async function readBcaPdfInBrowser(file: File, password?: string): Promise<BcaPdfReadOutcome> {
  try {
    const buffer = await file.arrayBuffer();
    const { getDocumentProxy } = await import("unpdf");
    const doc = await getDocumentProxy(new Uint8Array(buffer), password ? { password } : undefined);

    const pages: PdfTextItem[][] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const items: PdfTextItem[] = [];
      for (const raw of content.items) {
        if ("str" in raw && typeof raw.str === "string" && Array.isArray(raw.transform)) {
          items.push({
            str: raw.str,
            x: Number(raw.transform[4] ?? 0),
            y: Number(raw.transform[5] ?? 0),
          });
        }
      }
      pages.push(items);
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
