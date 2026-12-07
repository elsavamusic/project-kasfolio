"use client";
/**
 * Pembaca OCR bukti transfer / struk pembayaran 100% di sisi browser memakai Tesseract.js.
 * Gambar bukti transaksi nasabah TIDAK pernah di-upload ke server pihak ketiga.
 */
import { parseReceiptText, type ParsedReceipt } from "./receipt-parser";

export type ReceiptOcrOutcome =
  | { ok: true; data: ParsedReceipt }
  | { ok: false; message: string; rawText?: string };

const ALLOWED_IMAGE_RE = /\.(png|jpe?g|webp|bmp|gif)$/i;

export async function readReceiptImageInBrowser(
  file: File,
  onProgress?: (percent: number, label: string) => void,
): Promise<ReceiptOcrOutcome> {
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, message: "Ukuran gambar terlalu besar (maksimal 10 MB)." };
  }
  if (!file.type.startsWith("image/") && !ALLOWED_IMAGE_RE.test(file.name)) {
    return {
      ok: false,
      message: "Format file salah. Upload gambar bukti transfer / struk (.jpg, .png, atau .webp).",
    };
  }

  let worker: Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>> | null = null;
  try {
    onProgress?.(10, "Menyiapkan mesin pembaca struk...");
    const { createWorker } = await import("tesseract.js");
    worker = await createWorker("eng", 1, {
      logger: (m) => {
        if (m.status === "loading tesseract core") onProgress?.(20, "Memuat mesin OCR...");
        else if (m.status === "loading language traineddata") onProgress?.(40, "Memuat kamus teks...");
        else if (m.status === "recognizing text" && typeof m.progress === "number") {
          onProgress?.(Math.min(95, 45 + Math.round(m.progress * 50)), "Membaca detail bukti transfer...");
        }
      },
    });

    const { data } = await worker.recognize(file);
    onProgress?.(100, "Selesai membaca struk");
    const parsed = parseReceiptText(data.text ?? "");
    if (!parsed.valid) {
      return {
        ok: false,
        message: parsed.errorReason ?? "Gambar ini tidak terdeteksi sebagai bukti transaksi yang valid.",
        rawText: data.text ?? "",
      };
    }
    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      message: "Gagal membaca gambar struk. Pastikan gambar tidak rusak dan koneksi internet aktif saat pertama kali memuat OCR.",
    };
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}
