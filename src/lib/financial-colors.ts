/**
 * Sistem Warna Finansial Global Kasfolio.
 *
 * Satu sumber kebenaran untuk warna data keuangan di seluruh halaman,
 * kartu ringkasan, tabel transaksi, wallet, grafik, dan laporan.
 *
 * Memisahkan secara tegas:
 * 1. Transaction Type (makna data): income/profit -> hijau, expense/loss -> merah, transfer -> biru, neutral -> abu-abu.
 * 2. Financial Balance (kondisi saldo / hasil bersih): > 0 -> hijau, < 0 -> merah, === 0 -> abu-abu.
 */

export type FinancialTone = "green" | "red" | "blue" | "neutral";

export type FinancialValueType =
  | "income"
  | "expense"
  | "transfer"
  | "profit"
  | "loss"
  | "balance"
  | "neutral";

export const financialColors = {
  green: {
    hex: "#16A36A",
    lightHex: "#34D399",
    text: "text-income",
    bg: "bg-income",
    softBg: "bg-[#ECFDF5]",
    border: "border-income/25",
  },
  red: {
    hex: "#DC3545",
    lightHex: "#F87171",
    text: "text-expense",
    bg: "bg-expense",
    softBg: "bg-[#FEF2F2]",
    border: "border-expense/25",
  },
  blue: {
    hex: "#2563EB",
    lightHex: "#60A5FA",
    text: "text-transfer",
    bg: "bg-transfer",
    softBg: "bg-[#EFF6FF]",
    border: "border-transfer/25",
  },
  neutral: {
    hex: "#64748B",
    lightHex: "#94A3B8",
    text: "text-neutral",
    bg: "bg-neutral",
    softBg: "bg-surface",
    border: "border-line",
  },
} as const satisfies Record<
  FinancialTone,
  { hex: string; lightHex: string; text: string; bg: string; softBg: string; border: string }
>;

/**
 * Menentukan tone warna finansial berdasarkan MAKNA DATA (`type`) dan nilai (`value`).
 * - Transaction Types (`income`, `profit`, `expense`, `loss`, `transfer`, `neutral`)
 *   SELALU mengikuti jenis datanya (tidak berubah karena tanda angka).
 * - `balance` (saldo wallet, total saldo, arus kas bersih, laba/rugi bersih)
 *   mengikuti kondisi aktual: > 0 hijau, < 0 merah, === 0 abu-abu.
 */
export function getFinancialTone(type: FinancialValueType, value = 0): FinancialTone {
  switch (type) {
    case "income":
    case "profit":
      return "green";
    case "expense":
    case "loss":
      return "red";
    case "transfer":
      return "blue";
    case "neutral":
      return "neutral";
    case "balance":
      if (value > 0) return "green";
      if (value < 0) return "red";
      return "neutral";
  }
}

export function getFinancialColor(type: FinancialValueType, value = 0) {
  return financialColors[getFinancialTone(type, value)];
}

/**
 * Menentukan warna untuk baris transaksi database (`income`, `expense`, `transfer_in`,
 * `transfer_out`, `refund`, `adjustment`, `opening`).
 */
export function getTransactionTypeColor(txType: string, signed: number) {
  if (txType === "income") return financialColors.green;
  if (txType === "expense") return financialColors.red;
  if (txType === "transfer_in" || txType === "transfer_out" || txType === "transfer") {
    return financialColors.blue;
  }
  if (txType === "adjustment" || txType === "opening") {
    return financialColors.neutral;
  }
  // Refund dan tipe turunan mengikuti arah kas aktualnya (positif hijau, negatif merah, nol netral).
  return getFinancialColor("balance", signed);
}

/**
 * Evaluasi kurva cubic-bezier(0.22, 1, 0.36, 1) (smooth slow-motion ease-out, tanpa bounce).
 * Dipakai untuk animasi counter angka Rupiah.
 */
export function easeOutQuinticBezier(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // Solusi akurat x(u) = t untuk P1=(0.22, 1), P2=(0.36, 1) via 6 iterasi Newton-Raphson.
  const x1 = 0.22;
  const x2 = 0.36;
  const y1 = 1.0;
  const y2 = 1.0;

  const sampleX = (u: number) => 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
  const sampleDX = (u: number) =>
    3 * (1 - u) * (1 - u) * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
  const sampleY = (u: number) => 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;

  let u = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t;
    const d = sampleDX(u);
    if (Math.abs(err) < 1e-5 || Math.abs(d) < 1e-6) break;
    u = Math.max(0, Math.min(1, u - err / d));
  }
  return Math.max(0, Math.min(1, sampleY(u)));
}
