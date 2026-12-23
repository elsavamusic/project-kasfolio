/**
 * Parser pintar bukti transaksi satuan (Struk Transfer / QRIS / E-Wallet Indonesia).
 * Mendukung myBCA, m-BCA, Livin' Mandiri, BRImo, BNI, GoPay, ShopeePay, DANA, OVO, QRIS.
 * Murni TypeScript agar 100% bisa diuji unit test & berjalan di sisi browser tanpa server.
 */

import { isSeabankReceipt, parseSeabankReceipt } from "./seabank-receipt";

export type ParsedReceipt = {
  valid: boolean;
  confidence: "high" | "medium" | "low";
  errorReason?: string;
  bankProvider: string;
  direction: "expense" | "income";
  /** false = arah uang tidak bisa dipastikan, pengguna harus memilih sendiri. */
  directionCertain?: boolean;
  /** Hal yang perlu diperiksa pengguna sebelum menyimpan. */
  reviewNotes?: string[];
  amount: number | null;
  date: string | null;
  time: string | null;
  beneficiaryName: string;
  beneficiaryAccount: string;
  transactionType: string;
  sourceOfFund: string;
  remarks: string;
  referenceNo: string;
  suggestedDescription: string;
  rawText: string;
};

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, aug: 8, agustus: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oct: 10, oktober: 10, october: 10,
  nov: 11, november: 11,
  des: 12, dec: 12, desember: 12, december: 12,
};

const KNOWN_LABELS_RE =
  /^(?:Beneficiary\s*Name|Beneficiary\s*Account|Nama\s*Penerima|Penerima|Rekening\s*Tujuan|No\.?\s*Rekening|Nomor\s*Tujuan|Transaction\s*Type|Jenis\s*Transaksi|Transfer\s*Currency|Source\s*of\s*Fund|Sumber\s*Dana|Dari\s*Rekening|Source\s*Currency|Transfer\s*Amount|Nominal|Jumlah\s*Transfer|Total\s*(?:Bayar|Transaksi|Pembayaran)|Biaya\s*Admin|Admin\s*Fee|Remarks|Berita|Catatan|Keterangan|Reference\s*No\.?|No\.?\s*Referensi|ID\s*Transaksi|Status|Tanggal|Waktu|Merchant|Kepada)\b/i;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Parsing angka nominal Indonesia maupun format IDR internasional (120,000.00 / 120.000,00 / 120.000). */
export function parseReceiptMoney(raw: string): number | null {
  let s = raw.trim().replace(/[^\d.,]/g, "");
  if (!s) return null;

  // Format internasional: 120,000.00 atau 1,250,000.00
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(s)) {
    const val = Math.round(Number(s.replace(/,/g, "")));
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  // Format Indonesia: 120.000,00 atau 1.250.000
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(s)) {
    s = s.replace(/\./g, "").replace(/,\d{1,2}$/, "");
    const val = Number(s);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  // Format desimal tanpa pemisah ribuan: 120000.00 atau 120000,00
  if (/^\d+[.,]\d{2}$/.test(s)) {
    const val = Math.round(Number(s.replace(",", ".")));
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  // Angka polos >= 100
  if (/^\d{3,12}$/.test(s)) {
    const val = Number(s);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  return null;
}

function detectBank(text: string): string {
  const u = text.toUpperCase();
  if (/\bMYBCA\b|\bM-BCA\b|\bBCA\b|TRANSFER TO BCA|291\s*-\s*307/i.test(u)) return "BCA";
  if (/\bMANDIRI\b|\bLIVIN/i.test(u)) return "Mandiri";
  if (/\bBRIMO\b|\bBANK BRI\b/i.test(u)) return "BRI";
  if (/\bBNI\b/i.test(u)) return "BNI";
  if (/\bSEABANK\b/i.test(u)) return "SeaBank";
  if (/\bBANK JAGO\b/i.test(u)) return "Bank Jago";
  if (/\bGOPAY\b/i.test(u)) return "GoPay";
  if (/\bSHOPEEPAY\b/i.test(u)) return "ShopeePay";
  if (/\bDANA\b/i.test(u)) return "DANA";
  if (/\bOVO\b/i.test(u)) return "OVO";
  if (/\bQRIS\b/i.test(u)) return "QRIS";
  return "Transfer / Struk";
}

function extractDateTime(text: string): { date: string | null; time: string | null } {
  let date: string | null = null;
  let time: string | null = null;

  // 1. Format "07 Dec 2026 13:12:18" atau "7 Des 2026, 13:12"
  const namedM = /(\d{1,2})\s+([A-Za-z]{3,10})\s+(20\d{2})(?:[\s,]+(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?)?/i.exec(text);
  if (namedM) {
    const day = Number(namedM[1]);
    const mon = MONTHS[namedM[2].toLowerCase()];
    const year = Number(namedM[3]);
    if (mon && day >= 1 && day <= 31) {
      date = `${year}-${pad2(mon)}-${pad2(day)}`;
      if (namedM[4] && namedM[5]) time = `${pad2(Number(namedM[4]))}:${pad2(Number(namedM[5]))}`;
    }
  }

  // 2. Format "07/12/2026 13:12" atau "07-12-2026"
  if (!date) {
    const slashM = /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/.exec(text);
    if (slashM) {
      const d = Number(slashM[1]);
      const m = Number(slashM[2]);
      const y = Number(slashM[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        date = `${y}-${pad2(m)}-${pad2(d)}`;
      }
    }
  }

  // 3. Format ISO "2026-12-07"
  if (!date) {
    const isoM = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text);
    if (isoM) date = `${isoM[1]}-${isoM[2]}-${isoM[3]}`;
  }

  // Jam terpisah: "13:12:18" atau "13:12 WIB"
  if (!time) {
    const timeM = /\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/.exec(text);
    if (timeM) time = `${pad2(Number(timeM[1]))}:${timeM[2]}`;
  }

  return { date, time };
}

function extractAmount(text: string): number | null {
  // Prioritaskan baris dengan label nominal / IDR / Rp
  const prioritized = [
    /(?:Transfer\s*Amount|Total\s*(?:Bayar|Pembayaran|Transaksi)|Nominal|Jumlah(?:\s*Transfer)?)\s*[:\-]?\s*(?:IDR|Rp\.?)\s*([\d.,]+)/i,
    /\b(?:IDR|Rp\.?)\s*([\d]{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)/i,
    /\b(?:IDR|Rp\.?)\s*([\d.,]{4,})/i,
  ];
  for (const re of prioritized) {
    const m = re.exec(text);
    if (m) {
      const val = parseReceiptMoney(m[1]);
      if (val && val >= 100) return val;
    }
  }
  return null;
}

/**
 * Ekstrak nilai dari pasangan "Label   Nilai" (termasuk nilai yang terpecah ke 1–2 baris di bawahnya).
 */
function extractField(
  lines: string[],
  labelRe: RegExp,
  opts: { multiline?: boolean; maxExtraLines?: number; joinWith?: string } = {},
): string {
  const maxExtra = opts.multiline ? (opts.maxExtraLines ?? 2) : 0;
  const joinWith = opts.joinWith ?? " ";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = labelRe.exec(line);
    if (!m) continue;

    let rest = line.slice(m.index + m[0].length).replace(/^[\s:|—–-]+/, "").trim();
    const parts: string[] = [];
    if (rest) parts.push(rest);

    for (let k = 1; k <= maxExtra && i + k < lines.length; k++) {
      const next = lines[i + k].trim();
      if (!next) break;
      if (KNOWN_LABELS_RE.test(next)) break;
      // Hindari menyedot noise watermark "BCA" sendirian
      if (/^(?:BCA|GRUP\s*BCA|WIB|WITA|WIT)$/i.test(next)) continue;
      parts.push(next);
    }

    rest = parts.join(joinWith).replace(/\s+/g, " ").trim();
    if (rest) return rest;
  }
  return "";
}

/** Bersihkan teks OCR dari watermark berulang (seperti watermark miring "BCA" pada myBCA). */
function normalizeOcrLines(rawText: string): string[] {
  return rawText
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[|©®™]+/g, " ").replace(/\s+/g, " ").trim())
    .filter((l) => {
      if (!l) return false;
      // Hapus baris yang hanya noise 1-2 simbol atau watermark "BCA" berulang
      if (/^(?:BCA\s*)+$/i.test(l)) return false;
      if (/^[-_=.~•·*]+$/.test(l)) return false;
      return true;
    });
}

export function parseReceiptText(rawText: string): ParsedReceipt {
  if (isSeabankReceipt(rawText)) return parseSeabankReceipt(rawText);
  const lines = normalizeOcrLines(rawText);
  const cleanedFull = lines.join("\n");

  // Logo "BCA" di kop struk dibuang sebagai noise, jadi transfer BCA ke SeaBank bisa keliru dikira struk SeaBank.
  const detected = detectBank(cleanedFull);
  const bankProvider = detected === "SeaBank" && /^\s*(?:BCA\s*)+$/im.test(rawText) ? "BCA" : detected;
  const amount = extractAmount(cleanedFull);
  const { date, time } = extractDateTime(cleanedFull);

  const beneficiaryName = extractField(
    lines,
    /(?:Beneficiary\s*Name|Nama\s*Penerima|Penerima|Nama\s*Tujuan|Merchant|Kepada)/i,
    { multiline: false },
  ).replace(/\s+(?:BCA)$/i, "");

  const beneficiaryAccount = extractField(
    lines,
    /(?:Beneficiary\s*Account|Rekening\s*Tujuan|No\.?\s*Rekening\s*Tujuan|No\.?\s*Rekening|Nomor\s*Tujuan)/i,
    { multiline: false },
  ).replace(/\s*-\s*/g, "-");

  const transactionType = extractField(
    lines,
    /(?:Transaction\s*Type|Jenis\s*Transaksi|Tipe\s*Transaksi)/i,
    { multiline: true, maxExtraLines: 1 },
  );

  const sourceOfFund = extractField(
    lines,
    /(?:Source\s*of\s*Fund|Sumber\s*Dana|Dari\s*Rekening|Rekening\s*Sumber)/i,
    { multiline: false },
  ).replace(/\s*-\s*/g, "-");

  const remarks = extractField(lines, /(?:Remarks|Berita|Catatan|Keterangan)/i, { multiline: false });

  const rawRef = extractField(
    lines,
    /(?:Reference\s*No\.?|No\.?\s*Referensi|Nomor\s*Referensi|ID\s*Transaksi|Ref\.?\s*No\.?)/i,
    { multiline: true, maxExtraLines: 2, joinWith: "" },
  );
  const referenceNo = rawRef.replace(/\s+/g, "");

  const isIncome = /\b(?:Transfer\s*Masuk|Uang\s*Masuk|Dana\s*Masuk|Diterima\s*dari)\b/i.test(cleanedFull);
  const direction: "expense" | "income" = isIncome ? "income" : "expense";

  const hasReceiptKeywords =
    /\b(?:Transfer|Successful|Berhasil|Pembayaran|QRIS|Beneficiary|Penerima|Reference|Referensi|Source\s*of\s*Fund|Nominal|Total\s*Bayar|IDR|Rp)\b/i.test(
      cleanedFull,
    );

  // Validasi negatif: tolak gambar/teks yang tidak mengandung nominal & kata kunci bukti transaksi
  if (!amount || !hasReceiptKeywords) {
    return {
      valid: false,
      confidence: "low",
      errorReason: !amount
        ? "Nominal transaksi tidak ditemukan pada gambar/teks ini. Pastikan gambar adalah bukti transfer / struk pembayaran yang jelas (tidak buram atau terpotong)."
        : "Dokumen ini tidak terdeteksi sebagai bukti transfer atau struk pembayaran yang valid.",
      bankProvider,
      direction,
      amount,
      date,
      time,
      beneficiaryName,
      beneficiaryAccount,
      transactionType,
      sourceOfFund,
      remarks,
      referenceNo,
      suggestedDescription: "",
      rawText,
    };
  }

  let suggestedDescription = "";
  if (beneficiaryName) {
    suggestedDescription = direction === "income" ? `Terima dari ${beneficiaryName}` : `Transfer ke ${beneficiaryName}`;
  } else if (transactionType) {
    suggestedDescription = transactionType;
  } else if (remarks) {
    suggestedDescription = remarks;
  } else {
    suggestedDescription = `${bankProvider} · Transaksi`;
  }

  const matchedDetails = [beneficiaryName, beneficiaryAccount, transactionType, date, referenceNo].filter(Boolean).length;
  const confidence: "high" | "medium" | "low" = matchedDetails >= 3 ? "high" : matchedDetails >= 1 ? "medium" : "low";

  return {
    valid: true,
    confidence,
    bankProvider,
    direction,
    amount,
    date,
    time,
    beneficiaryName,
    beneficiaryAccount,
    transactionType,
    sourceOfFund,
    remarks,
    referenceNo,
    suggestedDescription,
    rawText,
  };
}

export type ReceiptGoalInput = {
  direction: "expense" | "income";
  amount: number;
  date: string;
  time?: string;
  beneficiaryName?: string;
  beneficiaryAccount?: string;
  transactionType?: string;
  sourceOfFund?: string;
  referenceNo?: string;
  remarks?: string;
  fundingSource?: string; // mis. "Dari Gaji Bulanan", "Dari Kas Usaha"
  goalPurpose?: string; // mis. "Keluarga / Orang Tua", "Tabungan DP Rumah"
};

/**
 * Bangun catatan terstruktur & ringkasan teks goals otomatis dari detail bukti transaksi satuan.
 */
export function buildStructuredReceiptSummary(input: ReceiptGoalInput): {
  description: string;
  notes: string;
  shareText: string;
} {
  const name = input.beneficiaryName?.trim();
  const txType = input.transactionType?.trim();
  const description = name
    ? `${input.direction === "income" ? "Terima dari" : "Transfer ke"} ${name}${input.goalPurpose ? ` (${input.goalPurpose})` : ""}`.slice(0, 180)
    : `${txType || "Transaksi"}${input.goalPurpose ? ` · ${input.goalPurpose}` : ""}`.slice(0, 180);

  const noteLines: string[] = [];
  if (name) {
    noteLines.push(`${input.direction === "income" ? "Pengirim" : "Penerima"}: ${name}${input.beneficiaryAccount?.trim() ? ` (${input.beneficiaryAccount.trim()})` : ""}`);
  } else if (input.beneficiaryAccount?.trim()) {
    noteLines.push(`Rekening ${input.direction === "income" ? "Pengirim" : "Tujuan"}: ${input.beneficiaryAccount.trim()}`);
  }
  if (txType) noteLines.push(`Jenis: ${txType}`);
  if (input.fundingSource?.trim() || input.goalPurpose?.trim()) {
    const parts = [input.fundingSource?.trim(), input.goalPurpose?.trim()].filter(Boolean);
    noteLines.push(`Peruntukan / Goals: ${parts.join(" → ")}`);
  }
  if (input.sourceOfFund?.trim()) noteLines.push(`Sumber Dana: ${input.sourceOfFund.trim()}`);
  if (input.remarks?.trim()) noteLines.push(`Berita: ${input.remarks.trim()}`);
  if (input.referenceNo?.trim()) noteLines.push(`Ref: ${input.referenceNo.trim()}`);

  const formattedRp = `Rp${Math.abs(Math.round(input.amount)).toLocaleString("id-ID")}`;
  const shareLines = [
    `[Kasfolio · Catatan Transaksi]`,
    `Tanggal: ${input.date}${input.time ? ` ${input.time}` : ""}`,
    `Nominal: ${input.direction === "income" ? "+" : "-"}${formattedRp}`,
    ...noteLines,
  ];

  return {
    description,
    notes: noteLines.join(" | ").slice(0, 950),
    shareText: shareLines.join("\n"),
  };
}
