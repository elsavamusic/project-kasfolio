/**
 * Identitas sumber mutasi (bank + channel) dan deteksinya dari isi dokumen.
 * Murni TypeScript supaya bisa dites tanpa browser.
 */
export type BankId = "bca" | "seabank";

export type BankSource = {
  bank: BankId;
  /** Channel asal bila tertulis di dokumen, mis. "myBCA". Null = tidak diketahui. */
  channel: string | null;
};

export const BANKS: Record<BankId, { name: string; logo: string }> = {
  bca: { name: "BCA", logo: "/bank/bca.svg" },
  seabank: { name: "SeaBank", logo: "/bank/seabank.svg" },
};

/**
 * Penanda yang hanya ditulis bank penerbit di kop dokumennya sendiri.
 * Kata "BCA" atau "SeaBank" saja tidak cukup: nama bank lain muncul sebagai rekening lawan transaksi.
 */
const SEABANK_ISSUER = [/\bNO\.?\s*REKENING\s+SEABANK\b/i, /\bcs@seabank\.co\.id\b/i, /\bPT\s+BANK\s+SEABANK\s+INDONESIA\b/i];
const BCA_ISSUER = [/\bREKENING\s+(?:TAHAPAN|GIRO)\b/i, /\bTAHAPAN\s+(?:XPRESI|GOLD|BCA)\b/i, /\bKLIK\s?BCA\b/i, /\bMYBCA\b/i];

export function detectStatementBank(headerText: string): BankId | null {
  const sea = SEABANK_ISSUER.some((re) => re.test(headerText));
  const bca = BCA_ISSUER.some((re) => re.test(headerText));
  if (sea === bca) return null; // tidak ada penanda, atau dua-duanya: jangan menebak
  return sea ? "seabank" : "bca";
}

export function detectBcaChannel(text: string): string | null {
  if (/\bmyBCA\b/i.test(text)) return "myBCA";
  if (/\bKlik\s?BCA\b/i.test(text)) return "KlikBCA";
  if (/\bm-BCA\b|\bBCA\s+mobile\b/i.test(text)) return "m-BCA";
  return null;
}

/** Bentuk nomor referensi untuk dibandingkan. OCR sering menukar O/0 dan I/L/1. */
export function normalizeReference(raw: string | null | undefined): string {
  return (raw ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

/** Nomor referensi disimpan di catatan transaksi sebagai "Ref: ...", jadi database tidak perlu diubah. */
export function referenceFromNotes(notes: string | null | undefined): string {
  const m = /(?:^|\|\s*|\n\s*)Ref:\s*([A-Za-z0-9][A-Za-z0-9./-]*)/.exec(notes ?? "");
  return m ? normalizeReference(m[1]) : "";
}

export function notesWithReference(notes: string | null, reference: string | null): string | null {
  // Hanya karakter yang bisa dibaca lagi oleh referenceFromNotes, supaya nomornya tidak terpotong.
  const ref = reference?.replace(/[^A-Za-z0-9./-]/g, "").replace(/^[^A-Za-z0-9]+/, "") ?? "";
  if (!ref || referenceFromNotes(notes)) return notes;
  const tail = `Ref: ${ref}`;
  return notes ? `${notes.slice(0, 1000 - tail.length - 3)} | ${tail}` : tail;
}
