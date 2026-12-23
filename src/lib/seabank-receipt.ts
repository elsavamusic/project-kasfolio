/**
 * Pembaca "Bukti Transaksi" SeaBank (satu transaksi) dari teks OCR screenshot.
 * Kuncinya baris Dari / Ke: rekening SeaBank di "Ke" berarti uang masuk, di "Dari" berarti uang keluar.
 */
import { parseReceiptMoney, type ParsedReceipt } from "./receipt-parser";

const LABELS = [/^Bukti Transaksi/im, /^Jumlah Transfer\b/im, /^No\.?\s*Transaksi\b/im, /^Metode Transaksi\b/im, /^Waktu Transaksi\b/im];
const ANY_LABEL = /^(?:Dari|Ke|Jumlah|Biaya|Total|No\.?\s*Transaksi|Metode|Waktu|Catatan|Butuh Bantuan|Resi ini)\b/i;

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8,
  sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
};

/** Dikenali dari susunan labelnya, karena nama bank lain bisa muncul sebagai lawan transaksi. */
export function isSeabankReceipt(text: string): boolean {
  return /sea\s?bank/i.test(text) && LABELS.filter((re) => re.test(text)).length >= 3;
}

/** Isi sebuah label: sisa barisnya ditambah baris berikutnya sampai label lain. */
function section(lines: string[], label: RegExp): string[] {
  const i = lines.findIndex((l) => label.test(l));
  if (i < 0) return [];
  const out = [lines[i].replace(label, "").trim()];
  for (let k = i + 1; k < lines.length && !ANY_LABEL.test(lines[k]); k++) out.push(lines[k]);
  return out.filter(Boolean);
}

/** "(o) Tokopedia" + "JAGO: ****0099" menjadi nama, bank, dan 4 digit akhir. */
function party(lines: string[]) {
  const accountIdx = lines.findIndex((l) => /[A-Za-z]\s*:\s*\S*\d{3,4}\s*$/.test(l));
  const accountLine = accountIdx >= 0 ? lines[accountIdx] : "";
  const m = /([A-Za-z][A-Za-z .]*?)\s*:\s*\S*?(\d{3,4})\s*$/.exec(accountLine);
  const name = (accountIdx >= 0 ? lines.slice(0, accountIdx) : lines)
    .join(" ")
    .replace(/^(?:\([^)]{0,3}\)|[^A-Za-z0-9]+|[a-z0]\s)+\s*/, "") // sisa ikon profil yang terbaca sebagai simbol
    .trim();
  return { name, bank: m?.[1].trim() ?? "", last4: m?.[2] ?? "" };
}

export function parseSeabankReceipt(rawText: string): ParsedReceipt {
  const lines = rawText.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const from = party(section(lines, /^Dari\b/i));
  const to = party(section(lines, /^Ke\b/i));
  const isSea = (bank: string) => /sea\s?bank/i.test(bank);
  const review: string[] = [];

  const incoming = isSea(to.bank) && !isSea(from.bank) && !!from.bank;
  const outgoing = isSea(from.bank) && !isSea(to.bank);
  const directionCertain = incoming || outgoing;
  if (!directionCertain) review.push("Uang masuk atau keluar belum bisa dipastikan dari bukti ini. Pilih jenisnya dulu.");
  const direction = incoming ? "income" : "expense";
  const other = incoming ? from : to;
  const own = incoming ? to : from;

  const headline = /^\W*rp\.?\s*([\d.,]+)$/i.exec(lines.find((l) => /^\W*rp\.?\s*[\d.,]+$/i.test(l)) ?? "");
  const labelled = /rp\.?\s*([\d.,]+)/i.exec(section(lines, /^Jumlah Transfer\b/i).join(" "));
  const big = headline ? parseReceiptMoney(headline[1]) : null;
  const small = labelled ? parseReceiptMoney(labelled[1]) : null;
  const amount = small ?? big;
  if (amount && (!big || !small)) review.push("Nominal hanya terbaca di satu tempat. Cocokkan dengan bukti aslinya.");
  else if (big !== small) review.push("Dua nominal di bukti ini terbaca berbeda. Cocokkan dengan bukti aslinya.");

  const fee = /rp\.?\s*([\d.,]+)/i.exec(section(lines, /^Biaya[A-Za-z ]*/i).join(" "));
  const feeAmount = fee ? parseReceiptMoney(fee[1]) : null;
  if (feeAmount) review.push(`Ada biaya Rp${feeAmount.toLocaleString("id-ID")} yang belum termasuk nominal. Catat terpisah bila perlu.`);

  const when = /(\d{1,2})\s+([A-Za-z]{3,9})\s+(20\d{2})(?:\D{1,3}(\d{1,2})[:.](\d{2}))?/.exec(section(lines, /^Waktu Transaksi\b/i).join(" "));
  const mon = when ? MONTHS[when[2].slice(0, 3).toLowerCase()] : undefined;
  const date = when && mon ? `${when[3]}-${String(mon).padStart(2, "0")}-${when[1].padStart(2, "0")}` : null;
  const time = when?.[4] ? `${when[4].padStart(2, "0")}:${when[5]}` : null;
  if (!date) review.push("Tanggal tidak terbaca. Isi tanggalnya dulu.");

  const referenceNo = section(lines, /^No\.?\s*Transaksi\b/i).join("").replace(/[^A-Za-z0-9]/g, "");
  const transactionType = section(lines, /^Metode Transaksi\b/i)[0] ?? "";
  const remarks = section(lines, /^Catatan\b/i).join(" ").slice(0, 200);
  const account = (p: typeof from) => (p.last4 ? `${p.bank} ••••${p.last4}` : p.bank);
  const otherName = other.name || other.bank;

  return {
    valid: !!amount,
    errorReason: amount ? undefined : "Nominal pada bukti SeaBank tidak terbaca. Pastikan gambar jelas, tidak buram, dan tidak terpotong.",
    confidence: !amount ? "low" : review.length ? "medium" : "high",
    bankProvider: "SeaBank",
    direction,
    directionCertain,
    reviewNotes: review,
    amount,
    date,
    time,
    beneficiaryName: otherName,
    beneficiaryAccount: account(other),
    transactionType,
    sourceOfFund: direction === "expense" ? account(own) : "",
    remarks,
    referenceNo,
    suggestedDescription: !amount ? "" : otherName ? (incoming ? `Terima dari ${otherName}` : `Transfer ke ${otherName}`) : "SeaBank · Transaksi",
    rawText,
  };
}
