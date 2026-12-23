/**
 * Parser PDF "Rekening Koran" SeaBank (e-Statement bulanan dari aplikasi SeaBank).
 *
 * Dibuat dari file asli. Tabelnya: TANGGAL | TRANSAKSI | KELUAR | MASUK | SALDO AKHIR.
 * Angka rata kanan, dan tanggal + angka berada di tengah tinggi blok keterangan yang terdiri dari 2-4 baris.
 * Setiap baris dicocokkan dengan saldo berjalan; yang tidak cocok ditandai, bukan ditebak.
 */
import type { BcaChecksum, BcaParseResult, BcaTransaction, PdfTextItem } from "./bca-statement";
import type { BankSource } from "./bank-source";
import { toCsv } from "./csv";

export type StatementItem = PdfTextItem & { w?: number };

export type StatementTransaction = BcaTransaction & {
  /** Saldo setelah transaksi, bila ada di dokumen. */
  balance?: number | null;
  /** Alasan baris ini perlu diperiksa pengguna sebelum disimpan. */
  doubt?: string;
};

/** Hasil baca mutasi dari bank mana pun; bentuknya sama dengan hasil BCA supaya layar impor tetap satu. */
export type StatementResult = Omit<BcaParseResult, "transactions"> & {
  source: BankSource;
  transactions: StatementTransaction[];
};

const MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MEI: 5, MAY: 5, JUN: 6, JUL: 7, AGU: 8, AGT: 8, AUG: 8,
  SEP: 9, OKT: 10, OCT: 10, NOV: 11, DES: 12, DEC: 12,
};
const MONTH_NAMES = [
  "JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI", "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER",
];

const pad2 = (n: number) => String(n).padStart(2, "0");
const month = (s: string) => MONTHS[s.slice(0, 3).toUpperCase()] ?? 0;

/** "1.628.915" atau "1.628.915,50" menjadi sen (bilangan bulat). Bentuk lain = null, tidak ditebak. */
export function parseSeabankCents(raw: string): number | null {
  const m = /^(\d{1,3}(?:\.\d{3})*)(?:,(\d{2}))?$/.exec(raw.trim());
  if (!m) return null;
  return Number(m[1].replace(/\./g, "")) * 100 + Number(m[2] ?? 0);
}

type Line = { y: number; items: StatementItem[]; text: string };

function toLines(items: StatementItem[], tolerance = 2.6): Line[] {
  const lines: Array<{ y: number; items: StatementItem[] }> = [];
  const sorted = items.filter((i) => i.str.trim() !== "").sort((a, b) => b.y - a.y || a.x - b.x);
  for (const it of sorted) {
    const line = lines.find((l) => Math.abs(l.y - it.y) <= tolerance);
    if (line) line.items.push(it);
    else lines.push({ y: it.y, items: [it] });
  }
  return lines.map((l) => {
    l.items.sort((a, b) => a.x - b.x);
    return { ...l, text: l.items.map((i) => i.str.trim()).join(" ").replace(/\s+/g, " ") };
  });
}

const right = (i: StatementItem) => i.x + (i.w ?? i.str.length * 5);

type Columns = { descX: number; out: number; in: number; balance: number };

/** Posisi kolom diambil dari judul tabel di tiap halaman, bukan angka tetap. */
function findColumns(line: Line): Columns | null {
  if (!/TANGGAL.*TRANSAKSI.*KELUAR.*MASUK.*SALDO\s*AKHIR/i.test(line.text)) return null;
  const at = (re: RegExp) => line.items.findIndex((i) => re.test(i.str));
  const edge = (idx: number) => {
    const next = line.items[idx + 1];
    return next && /^\(IDR\)$/i.test(next.str.trim()) ? right(next) : right(line.items[idx]);
  };
  const [d, o, i, b] = [at(/^\s*TRANSAKSI/i), at(/KELUAR/i), at(/MASUK/i), at(/SALDO/i)];
  if (d < 0 || o < 0 || i < 0 || b < 0 || new Set([d, o, i, b]).size < 4) return null;
  return { descX: line.items[d].x, out: edge(o), in: edge(i), balance: edge(b) };
}

type RawRow = { page: number; day: number; month: number; rawDate: string; desc: string[]; out: string; in: string; balance: string };

/** Kelompokkan baris keterangan ke barisnya: jarak antar transaksi jauh lebih besar daripada antar baris teks. */
function assignDescriptions(anchors: Array<{ y: number; row: RawRow }>, desc: Line[]) {
  if (anchors.length === 0) return;
  const nearest = (y: number) => anchors.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
  const blocks: Line[][] = [];
  for (const line of desc) {
    const last = blocks[blocks.length - 1];
    if (last && last[last.length - 1].y - line.y <= 18) last.push(line);
    else blocks.push([line]);
  }
  for (const block of blocks) {
    const top = block[0].y;
    const bottom = block[block.length - 1].y;
    const inside = anchors.filter((a) => a.y <= top + 3 && a.y >= bottom - 3);
    for (const line of block) {
      (inside.length > 1 ? nearest(line.y) : (inside[0] ?? nearest((top + bottom) / 2))).row.desc.push(line.text);
    }
  }
}

function extractRows(pages: Line[][]): RawRow[] {
  const rows: RawRow[] = [];
  let inSavings = true;
  pages.forEach((lines, p) => {
    let cols: Columns | null = null;
    let anchors: Array<{ y: number; row: RawRow }> = [];
    let desc: Line[] = [];
    const flush = () => {
      assignDescriptions(anchors, desc);
      anchors = [];
      desc = [];
    };
    for (const line of lines) {
      const section = /^(.+?)\s*-\s*RINCIAN TRANSAKSI/i.exec(line.text);
      if (section) {
        flush();
        cols = null;
        inSavings = /^TABUNGAN$/i.test(section[1].trim());
        continue;
      }
      const header = findColumns(line);
      if (header) {
        flush();
        cols = header;
        continue;
      }
      if (!cols || !inSavings) continue;
      if (/^halaman\s+\d+/i.test(line.text) || /^(?:Ketentuan Umum|TOTAL\s*:)/i.test(line.text)) {
        flush();
        cols = null;
        continue;
      }
      const c = cols;
      const dateText = line.items.filter((i) => i.x < c.descX - 5).map((i) => i.str.trim()).join(" ");
      const numeric = line.items.filter((i) => i.x >= c.descX && right(i) > (c.descX + c.out) / 2 && /^[\d.,]+$/.test(i.str.trim()));
      const text = line.items.filter((i) => i.x >= c.descX - 5 && !numeric.includes(i));
      const dm = /^(\d{1,2})\s+([A-Z]{3,9})$/i.exec(dateText);
      if (dm && month(dm[2])) {
        const row: RawRow = { page: p + 1, day: Number(dm[1]), month: month(dm[2]), rawDate: dateText, desc: [], out: "", in: "", balance: "" };
        for (const n of numeric) {
          const edges = [["out", c.out], ["in", c.in], ["balance", c.balance]] as const;
          const [key] = edges.reduce((a, b) => (Math.abs(b[1] - right(n)) < Math.abs(a[1] - right(n)) ? b : a));
          row[key] = n.str.trim();
        }
        anchors.push({ y: line.y, row });
        rows.push(row);
      }
      if (text.length) desc.push({ y: line.y, items: text, text: text.map((i) => i.str.trim()).join(" ") });
    }
    flush();
  });
  return rows;
}

const WALLET_TOPUP = /\b(SHOPEEPAY|GOPAY|DANA|OVO|LINKAJA)\b/i;

/** Baris terakhir blok keterangan = jenis (Transfer/Pembayaran/Bunga), sebelumnya boleh ada "BANK 1234567890". */
export function describeSeabank(lines: string[], type: "income" | "expense", holder: string | null) {
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  const kind = clean.length > 1 ? clean[clean.length - 1] : "";
  const body = kind ? clean.slice(0, -1) : clean;
  const accountIdx = body.findIndex((l, i) => i > 0 && /^\S.*\s\d{6,}$/.test(l));
  const account = accountIdx >= 0 ? body[accountIdx] : null;
  const name = body.filter((_, i) => i !== accountIdx).join(" ").replace(/\s+/g, " ").trim();

  let description = name || kind || "Mutasi SeaBank";
  if (/^bunga\b/i.test(name)) description = "Bunga Tabungan SeaBank";
  else if (/^transfer$/i.test(kind)) description = type === "expense" ? `Transfer ke ${name}` : `Transfer masuk · ${name}`;

  let selfTransferReason: string | undefined;
  const wallet = WALLET_TOPUP.exec(name);
  if (holder && name.toUpperCase() === holder.toUpperCase()) {
    selfTransferReason = "Atas nama pemilik rekening sendiri (kemungkinan pindah antar rekening)";
  } else if (type === "expense" && wallet) {
    selfTransferReason = `Pembayaran ke ${wallet[1]} (Transfer jika ${wallet[1]} punya wallet sendiri)`;
  }
  return {
    description: description.slice(0, 120),
    rawDetails: ["SeaBank", kind, name, account].filter(Boolean).join(" | ").slice(0, 900),
    selfTransferReason,
  };
}

/** Tahun tidak tertulis di baris transaksi, jadi diambil dari periode. Null = tanggal di luar periode. */
function resolveDate(day: number, mon: number, start: string, end: string): string | null {
  for (const year of new Set([start.slice(0, 4), end.slice(0, 4)])) {
    const iso = `${year}-${pad2(mon)}-${pad2(day)}`;
    const real = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(real.getTime()) || real.getUTCDate() !== day) continue;
    if (iso >= start && iso <= end) return iso;
  }
  return null;
}

const rupiah = (cents: number | null) => (cents === null ? null : Math.round(cents / 100));

export function parseSeabankPages(pages: StatementItem[][]): StatementResult {
  const lines = pages.map((p) => toLines(p));
  const all = lines.flat();
  const warnings: string[] = [];

  const period = all.map((l) => /(\d{1,2})\s+([A-Z]{3,9})\s+(\d{4})\s+(?:sampai|s\/d|-)\s+(\d{1,2})\s+([A-Z]{3,9})\s+(\d{4})/i.exec(l.text)).find(Boolean);
  const start = period && month(period[2]) ? `${period[3]}-${pad2(month(period[2]))}-${pad2(Number(period[1]))}` : null;
  const end = period && month(period[5]) ? `${period[6]}-${pad2(month(period[5]))}-${pad2(Number(period[4]))}` : null;
  if (!start || !end) warnings.push("Periode mutasi tidak terbaca, jadi tahun transaksi harus diperiksa.");

  const accountLine = all.findIndex((l) => /NO\.?\s*REKENING\s+SEABANK/i.test(l.text));
  const account = accountLine >= 0 ? /SEABANK\s*:?\s*(\d{6,})/i.exec(all[accountLine].text)?.[1] : undefined;
  const holder = accountLine > 0 ? all[accountLine - 1].items[0].str.trim() : null;

  // Ringkasan: TABUNGAN <saldo awal> <keluar> <masuk> <saldo akhir>
  const summary = all
    .map((l) => /^TABUNGAN\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)$/i.exec(l.text))
    .find(Boolean);
  const [opening, totalOut, totalIn, closing] = summary
    ? summary.slice(1, 5).map(parseSeabankCents)
    : [null, null, null, null];

  const sum = { in: 0, out: 0, inCount: 0, outCount: 0 };
  let running = opening;
  const transactions: StatementTransaction[] = extractRows(lines).map((r) => {
    const outCents = r.out ? parseSeabankCents(r.out) : null;
    const inCents = r.in ? parseSeabankCents(r.in) : null;
    const balance = r.balance ? parseSeabankCents(r.balance) : null;
    const doubts: string[] = [];

    const type: "income" | "expense" = inCents !== null && outCents === null ? "income" : "expense";
    const cents = type === "income" ? inCents : outCents;
    if (!cents || (inCents !== null && outCents !== null)) doubts.push("Nominal tidak terbaca jelas.");
    if (balance === null) doubts.push("Saldo tidak terbaca.");
    else if (running !== null && cents && running + (type === "income" ? cents : -cents) !== balance) {
      doubts.push("Nominal tidak cocok dengan perubahan saldo.");
    }
    running = balance;

    const date = start && end ? resolveDate(r.day, r.month, start, end) : null;
    if (!date) doubts.push("Tanggal di luar periode mutasi.");
    if (r.desc.length === 0) doubts.push("Keterangan tidak terbaca.");

    if (type === "income") {
      sum.in += cents ?? 0;
      sum.inCount++;
    } else {
      sum.out += cents ?? 0;
      sum.outCount++;
    }
    const d = describeSeabank(r.desc, type, holder);
    return {
      date: date ?? "",
      rawDate: r.rawDate,
      description: d.description,
      rawDetails: d.rawDetails,
      amount: rupiah(cents) ?? 0,
      type,
      roundedCents: (cents ?? 0) % 100 !== 0,
      possibleSelfTransfer: !!d.selfTransferReason,
      selfTransferReason: d.selfTransferReason,
      page: r.page,
      balance: rupiah(balance),
      doubt: doubts.length ? doubts.join(" ") : undefined,
    };
  });

  const rounded = transactions.filter((t) => t.roundedCents).length;
  if (rounded) warnings.push(`${rounded} transaksi memiliki nilai sen dan dibulatkan ke Rupiah terdekat.`);

  const available = opening !== null && totalOut !== null && totalIn !== null && closing !== null;
  const matched =
    available && sum.in === totalIn && sum.out === totalOut && running === closing && transactions.every((t) => !t.doubt);
  if (!available) warnings.push("Ringkasan rekening tidak terbaca, jadi total belum bisa dicocokkan.");
  else if (!matched) warnings.push("Hasil baca belum cocok dengan ringkasan SeaBank. Periksa baris yang ditandai sebelum menyimpan.");

  const checksum: BcaChecksum = {
    available,
    matched,
    openingBalance: rupiah(opening),
    closingBalance: rupiah(closing),
    expectedCrTotal: rupiah(totalIn),
    expectedCrCount: null,
    expectedDbTotal: rupiah(totalOut),
    expectedDbCount: null,
    parsedCrTotal: Math.round(sum.in / 100),
    parsedCrCount: sum.inCount,
    parsedDbTotal: Math.round(sum.out / 100),
    parsedDbCount: sum.outCount,
  };
  const [y, m] = (end ?? "0-0").split("-").map(Number);
  const sameMonth = start && end && start.slice(0, 7) === end.slice(0, 7);
  return {
    source: { bank: "seabank", channel: "Rekening Koran PDF" },
    periodLabel: !start || !end ? null : sameMonth ? `${MONTH_NAMES[m - 1]} ${y}` : `${start} s.d. ${end}`,
    year: y,
    month: m,
    maskedAccount: account ? `••••${account.slice(-4)}` : null,
    accountHolder: holder,
    currency: "IDR",
    pageCount: pages.length,
    transactions,
    checksum,
    warnings,
  };
}

/** CSV untuk pratinjau. Kembar sah di file yang sama diberi (#2) seperti pada BCA. */
export function seabankStatementToCsv(result: StatementResult, opts: { excludeSelfTransfers?: boolean } = {}): string {
  const seen = new Map<string, number>();
  const body = result.transactions
    .filter((t) => !(opts.excludeSelfTransfers && t.possibleSelfTransfer))
    .map((t) => {
      const key = `${t.date}|${t.type}|${t.amount}|${t.description.trim().toLowerCase()}`;
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      return [
        t.date || t.rawDate,
        n > 1 ? `${t.description} (#${n})` : t.description,
        t.amount || "",
        t.type === "income" ? "pemasukan" : "pengeluaran",
        t.selfTransferReason ? `[Info: ${t.selfTransferReason}] ${t.rawDetails}` : t.rawDetails,
        t.balance ?? "",
        t.doubt ?? "",
      ];
    });
  return toCsv([["tanggal", "deskripsi", "nominal", "jenis", "catatan", "saldo", "periksa"], ...body]);
}
