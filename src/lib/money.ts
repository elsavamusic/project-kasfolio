/**
 * Membaca dan menulis nominal rupiah.
 * Semua nominal adalah bilangan bulat rupiah (tanpa sen).
 */
export const MAX_AMOUNT = 999_999_999_999;

export type ParseResult = { ok: true; value: number } | { ok: false; error: string };

const SUFFIXES: Array<[RegExp, number]> = [
  [/^(.*?)\s*(jt|juta)$/i, 1_000_000],
  [/^(.*?)\s*(rb|ribu|k)$/i, 1_000],
];

/**
 * Mengubah teks seperti "25.000", "Rp 1.250.000,00", "50,000.00", "25rb", "1,5jt"
 * menjadi angka. Tanda minus diizinkan hanya jika `allowNegative`.
 */
export function parseRupiah(input: unknown, opts: { allowNegative?: boolean; allowZero?: boolean } = {}): ParseResult {
  if (typeof input === "number") {
    if (!Number.isFinite(input) || !Number.isInteger(input)) {
      return { ok: false, error: "Nominal harus bilangan bulat rupiah." };
    }
    return checkRange(input, opts);
  }
  if (typeof input !== "string") return { ok: false, error: "Nominal wajib diisi." };

  let s = input.trim();
  if (s === "") return { ok: false, error: "Nominal wajib diisi." };

  let negative = false;
  // Tanda minus di depan, atau angka dalam kurung (gaya akuntansi).
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1).trim();
  }
  if (s.startsWith("-") || s.startsWith("−")) {
    negative = true;
    s = s.slice(1).trim();
  }
  s = s.replace(/^rp\.?\s*/i, "").replace(/^idr\s*/i, "");
  if (s.startsWith("-") || s.startsWith("−")) {
    negative = true;
    s = s.slice(1).trim();
  }
  s = s.replace(/\s+/g, "");

  let multiplier = 1;
  for (const [re, mult] of SUFFIXES) {
    const m = s.match(re);
    if (m) {
      s = m[1];
      multiplier = mult;
      break;
    }
  }

  if (!/^[0-9.,]+$/.test(s) || !/[0-9]/.test(s)) {
    return { ok: false, error: "Format nominal tidak dikenali." };
  }

  const num = normalizeNumber(s, multiplier !== 1);
  if (num === null) return { ok: false, error: "Format nominal tidak dikenali." };

  // Hitung dengan bilangan bulat supaya tidak ada galat float.
  const [intPart, fracPart = ""] = num.split(".");
  const scale = 10 ** fracPart.length;
  const scaled = BigInt(intPart + fracPart) * BigInt(multiplier);
  if (scaled % BigInt(scale) !== BigInt(0)) {
    return { ok: false, error: "Nominal rupiah tidak boleh memakai sen." };
  }
  const big = scaled / BigInt(scale);
  if (big > BigInt(MAX_AMOUNT)) return { ok: false, error: "Nominal terlalu besar (maksimal Rp999.999.999.999)." };
  const value = Number(big) * (negative ? -1 : 1);
  return checkRange(value, opts);
}

function checkRange(value: number, opts: { allowNegative?: boolean; allowZero?: boolean }): ParseResult {
  if (Math.abs(value) > MAX_AMOUNT) return { ok: false, error: "Nominal terlalu besar (maksimal Rp999.999.999.999)." };
  if (value < 0 && !opts.allowNegative) return { ok: false, error: "Nominal tidak boleh negatif." };
  if (value === 0 && !opts.allowZero) return { ok: false, error: "Nominal harus lebih dari 0." };
  return { ok: true, value: value === 0 ? 0 : value };
}

/**
 * Menentukan mana pemisah ribuan dan mana pemisah desimal.
 * Hasil: string angka dengan titik sebagai desimal (contoh "1250000.00"), atau null.
 */
function normalizeNumber(s: string, hasSuffix: boolean): string | null {
  const dots = (s.match(/\./g) ?? []).length;
  const commas = (s.match(/,/g) ?? []).length;
  if (dots === 0 && commas === 0) return s;

  const isThousands = (str: string, sep: string) => {
    const parts = str.split(sep);
    return parts[0].length >= 1 && parts[0].length <= 3 && parts.slice(1).every((p) => p.length === 3);
  };

  if (dots > 0 && commas > 0) {
    // Pemisah yang muncul terakhir = desimal.
    const lastDot = s.lastIndexOf(".");
    const lastComma = s.lastIndexOf(",");
    const decSep = lastDot > lastComma ? "." : ",";
    const thouSep = decSep === "." ? "," : ".";
    const [whole, frac, ...rest] = s.split(decSep);
    if (rest.length > 0 || frac === undefined || frac.length === 0) return null;
    if (frac.includes(thouSep)) return null;
    if (!isThousands(whole, thouSep)) return null;
    return whole.split(thouSep).join("") + "." + frac;
  }

  const sep = dots > 0 ? "." : ",";
  const count = dots + commas;
  if (count > 1) {
    // "1.250.000" atau "1,250,000" → ribuan.
    return isThousands(s, sep) ? s.split(sep).join("") : null;
  }
  // Satu pemisah saja.
  const [whole, frac] = s.split(sep);
  if (whole.length === 0 || frac.length === 0) return null;
  if (hasSuffix) return whole + "." + frac; // "1,5jt" → 1.5 juta
  if (frac.length === 3) return whole + frac; // "25.000" / "25,000" → ribuan
  return whole + "." + frac; // "25000,50" → desimal (nanti ditolak jika bukan ,00)
}

const formatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** 1250000 → "Rp1.250.000", -5000 → "−Rp5.000" */
export function formatRupiah(value: number, opts: { sign?: boolean } = {}): string {
  const abs = formatter.format(Math.abs(value));
  if (value < 0) return `−Rp${abs}`;
  if (opts.sign && value > 0) return `+Rp${abs}`;
  return `Rp${abs}`;
}

/**
 * Format input ketikan nominal secara langsung dengan pemisah ribuan titik:
 * "2000" → "2.000", "20000" → "20.000", "120000" → "120.000".
 */
export function formatNominalInput(raw: string | number, opts: { allowNegative?: boolean } = {}): string {
  const str = typeof raw === "number" ? String(Math.trunc(raw)) : raw;
  const trimmed = str.trim();
  if (!trimmed) return "";
  const isNeg = opts.allowNegative && trimmed.startsWith("-");
  const digits = trimmed.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!digits) return isNeg ? "-" : "";
  const capped = digits.slice(0, 12);
  const formatted = capped.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return isNeg ? `-${formatted}` : formatted;
}
