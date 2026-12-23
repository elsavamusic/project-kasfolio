/**
 * Parser khusus e-Statement PDF BCA (Rekening Tahapan / Xpresi / Bisnis).
 *
 * Murni TypeScript (tanpa ketergantungan DOM/Node), sehingga bisa dijalankan
 * 100% di browser (file PDF nasabah tidak pernah dikirim ke server) sekaligus
 * diuji penuh oleh Vitest.
 */
import { toCsv } from "./csv";

export type PdfTextItem = {
  str: string;
  x: number;
  y: number;
};

export type BcaTransaction = {
  /** Tanggal ISO "YYYY-MM-DD" */
  date: string;
  /** Tanggal asli pada kolom TANGGAL BCA, mis. "01/08" */
  rawDate: string;
  /** Deskripsi bersih & mudah dibaca */
  description: string;
  /** Keterangan lengkap asli dari mutasi BCA */
  rawDetails: string;
  /** Nominal bulat rupiah (selalu positif) */
  amount: number;
  /** expense = DB (uang keluar), income = CR (uang masuk) */
  type: "income" | "expense";
  /** True jika nominal asli mengandung sen bukan .00 dan dibulatkan */
  roundedCents: boolean;
  /** True jika terindikasi top-up e-wallet / tarik tunai ATM / transfer ke diri sendiri */
  possibleSelfTransfer: boolean;
  /** Alasan penanda transfer sendiri (untuk tooltip/badge UI) */
  selfTransferReason?: string;
  /** Nomor halaman PDF tempat transaksi ditemukan */
  page: number;
};

export type BcaChecksum = {
  available: boolean;
  matched: boolean;
  openingBalance: number | null;
  closingBalance: number | null;
  expectedCrTotal: number | null;
  expectedCrCount: number | null;
  expectedDbTotal: number | null;
  expectedDbCount: number | null;
  parsedCrTotal: number;
  parsedCrCount: number;
  parsedDbTotal: number;
  parsedDbCount: number;
};

export type BcaParseResult = {
  periodLabel: string | null;
  year: number;
  month: number;
  maskedAccount: string | null;
  accountHolder: string | null;
  currency: string;
  pageCount: number;
  transactions: BcaTransaction[];
  checksum: BcaChecksum;
  warnings: string[];
};

const MONTH_MAP: Record<string, number> = {
  JANUARI: 1, JANUARY: 1, JAN: 1,
  FEBRUARI: 2, FEBRUARY: 2, FEB: 2,
  MARET: 3, MARCH: 3, MAR: 3,
  APRIL: 4, APR: 4,
  MEI: 5, MAY: 5,
  JUNI: 6, JUNE: 6, JUN: 6,
  JULI: 7, JULY: 7, JUL: 7,
  AGUSTUS: 8, AUGUST: 8, AGU: 8, AGT: 8, AUG: 8,
  SEPTEMBER: 9, SEP: 9, SEPT: 9,
  OKTOBER: 10, OCTOBER: 10, OKT: 10, OCT: 10,
  NOVEMBER: 11, NOV: 11,
  DESEMBER: 12, DECEMBER: 12, DES: 12, DEC: 12,
};

function parseBcaNumber(raw: string): { value: number; rounded: boolean } | null {
  const clean = raw.trim().replace(/,/g, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(clean)) return null;
  const num = Number(clean);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.abs(num - Math.round(num)) > 0.001;
  return { value: Math.round(num), rounded };
}

function maskAccount(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length <= 4) return digits;
  return `••••${digits.slice(-4)}`;
}

/**
 * Kelompokkan item teks PDF satu halaman menjadi baris visual (berdasarkan koordinat Y).
 * PDF menggunakan koordinat Y dari bawah ke atas, jadi diurutkan Y menurun lalu X menaik.
 */
function groupItemsToLines(items: PdfTextItem[], yTolerance = 2.6): PdfTextItem[][] {
  const valid = items
    .map((it) => ({ ...it, str: it.str.replace(/\u00a0/g, " ") }))
    .filter((it) => it.str.trim() !== "");
  valid.sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: Array<{ y: number; items: PdfTextItem[] }> = [];
  for (const item of valid) {
    const existing = lines.find((l) => Math.abs(l.y - item.y) <= yTolerance);
    if (existing) {
      existing.items.push(item);
    } else {
      lines.push({ y: item.y, items: [item] });
    }
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x);
  return lines.map((l) => l.items);
}

function lineText(items: PdfTextItem[]): string {
  return items
    .map((i) => i.str.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

type ColBounds = {
  ketX: number;
  cbgX: number;
  mutasiX: number;
  saldoX: number;
};

const DEFAULT_COLS: ColBounds = { ketX: 85, cbgX: 300, mutasiX: 355, saldoX: 480 };

function detectColBounds(lines: PdfTextItem[][]): { headerIndex: number; bounds: ColBounds } | null {
  for (let i = 0; i < lines.length; i++) {
    const t = lineText(lines[i]).toUpperCase();
    if (t.includes("TANGGAL") && t.includes("KETERANGAN") && t.includes("MUTASI")) {
      const findX = (kw: string) => lines[i].find((it) => it.str.toUpperCase().includes(kw))?.x;
      const ketX = findX("KETERANGAN");
      const cbgX = findX("CBG");
      const mutasiX = findX("MUTASI");
      const saldoX = findX("SALDO");
      return {
        headerIndex: i,
        bounds: {
          ketX: ketX !== undefined ? Math.max(60, ketX - 95) : DEFAULT_COLS.ketX,
          cbgX: cbgX !== undefined ? cbgX - 15 : DEFAULT_COLS.cbgX,
          mutasiX: mutasiX !== undefined ? mutasiX - 45 : DEFAULT_COLS.mutasiX,
          saldoX: saldoX !== undefined ? saldoX - 45 : DEFAULT_COLS.saldoX,
        },
      };
    }
  }
  return null;
}

const SELF_TRANSFER_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\bTARIKAN\s+ATM\b/i, reason: "Tarik tunai ATM (biasanya Transfer ke Dompet Cash)" },
  { re: /\bGOPAY\s*TOPUP\b|\b70001\/GOPAY/i, reason: "Top-up GoPay (Transfer jika GoPay punya wallet sendiri)" },
  { re: /\bSHOPEEPAY\b|\b12208\/SHOPEEPAY/i, reason: "Top-up ShopeePay (Transfer jika ShopeePay punya wallet sendiri)" },
  { re: /\b39010\/DANA\b|\bTOPUP\s*DANA\b/i, reason: "Top-up DANA (Transfer jika DANA punya wallet sendiri)" },
  { re: /\b39358\/OVO\b|\bOVO\s*TOPUP\b/i, reason: "Top-up OVO (Transfer jika OVO punya wallet sendiri)" },
  { re: /\bLINKAJA\b|\bFLAZZ\b/i, reason: "Top-up e-wallet / kartu uang elektronik" },
];

/** Bersihkan keterangan multi-baris BCA menjadi judul transaksi yang rapi & mudah dibaca. */
export function cleanBcaDescription(
  rawLines: string[],
  accountHolder: string | null,
): { description: string; rawDetails: string; possibleSelfTransfer: boolean; selfTransferReason?: string } {
  const joined = rawLines.map((l) => l.trim()).filter(Boolean);
  const rawDetails = joined.join(" | ").slice(0, 900);
  const full = joined.join(" ");

  let possibleSelfTransfer = false;
  let selfTransferReason: string | undefined;

  for (const p of SELF_TRANSFER_PATTERNS) {
    if (p.re.test(full)) {
      possibleSelfTransfer = true;
      selfTransferReason = p.reason;
      break;
    }
  }

  // Deteksi transfer dari/ke nama pemilik rekening sendiri (mis. BI-FAST dari bank lain milik sendiri).
  if (!possibleSelfTransfer && accountHolder) {
    const firstTwo = accountHolder.trim().toUpperCase().split(/\s+/).slice(0, 2).join(" ");
    if (firstTwo.length >= 6 && full.toUpperCase().includes(firstTwo) && /BI-FAST|SWITCHING|TRSF/i.test(full)) {
      possibleSelfTransfer = true;
      selfTransferReason = "Terdeteksi atas nama pemilik rekening sendiri (kemungkinan pindah antar bank)";
    }
  }

  // 1. Biaya admin
  if (/^BIAYA\s+ADM\b/i.test(full)) {
    return { description: "Biaya Admin BCA", rawDetails, possibleSelfTransfer: false };
  }
  // 2. Tarikan ATM
  if (/^TARIKAN\s+ATM\b/i.test(full)) {
    return { description: "Tarik Tunai ATM", rawDetails, possibleSelfTransfer: true, selfTransferReason: selfTransferReason ?? "Tarik tunai ATM" };
  }
  // 3. Bunga / Pajak Bunga
  if (/^BUNGA\b/i.test(full)) return { description: "Bunga Bank BCA", rawDetails, possibleSelfTransfer: false };
  if (/^PAJAK\s+BUNGA\b/i.test(full)) return { description: "Pajak Bunga BCA", rawDetails, possibleSelfTransfer: false };

  // 4. QRIS (`TRANSAKSI DEBIT ... 00000.00MERCHANT`)
  const qrisMatch = /0{4,5}\.00\s*([A-Za-z0-9][^\n|]{1,60})/.exec(full);
  if (qrisMatch && /QR\s+\d+|TRANSAKSI\s+DEBIT/i.test(full)) {
    const merchant = qrisMatch[1].trim().replace(/\s+/g, " ");
    return { description: `QRIS · ${merchant}`.slice(0, 120), rawDetails, possibleSelfTransfer, selfTransferReason };
  }

  // 5. Virtual Account (`12208/SHOPEEPAY`, `70001/GOPAY TOPUP`, `12608/SHOPEE`, `26688/TikTok`, `20817/XL PRE-PAID`)
  // Cari per baris agar tidak menyeret tanda "-" atau nomor telepon di baris berikutnya.
  for (const line of joined) {
    const vaMatch = /\b\d{5,6}\/(?!FTFVA|FTSCY|PYBCA)([A-Za-z0-9][A-Za-z0-9 _.-]{1,40})/.exec(line);
    if (vaMatch) {
      const target = vaMatch[1].trim();
      const label = /TOPUP|SHOPEEPAY|DANA|OVO|LINKAJA/i.test(target) ? `Top Up ${target}` : `VA · ${target}`;
      return { description: label.slice(0, 120), rawDetails, possibleSelfTransfer, selfTransferReason };
    }
  }

  // 6. Transfer E-Banking / BI-FAST / Switching / Kredit Otomatis
  const meaningful = joined
    .map((l) =>
      l
        .replace(/^(?:TRSF E-BANKING (?:DB|CR)|TRANSAKSI DEBIT|BI-FAST (?:CR|DB)|SWITCHING (?:CR|DB)|KR OTOMATIS|BIF TRANSFER DR)\b\s*/i, "")
        .replace(/^\d{4}\/(?:FTSCY|FTFVA|PYBCA)\/\S+\s*/i, "")
        .trim(),
    )
    .filter((l) => {
      if (!l) return false;
      const u = l.toUpperCase();
      if (
        /^TANGGAL\s*:?\s*\d{2}\/\d{2}$/.test(u) ||
        /^TGL:\s*\d{2}\/\d{2}$/.test(u) ||
        /^\d{4}\/(FTSCY|FTFVA|PYBCA)\//.test(u) ||
        /^\d{1,12}\.\d{2}$/.test(u) ||
        /^[-/]+$/.test(u) ||
        /^\d{3,6}$/.test(u) ||
        /^\d{10,}$/.test(u) ||
        /^DR\s+\d{3}$/.test(u)
      ) {
        return false;
      }
      return true;
    });

  if (meaningful.length > 0) {
    const prefix = /BI-FAST/i.test(full)
      ? "BI-FAST · "
      : /SWITCHING/i.test(full)
        ? "Transfer · "
        : /KR OTOMATIS/i.test(full)
          ? "Kredit Otomatis · "
          : /TRSF E-BANKING DB/i.test(full)
            ? "Transfer ke "
            : /TRSF E-BANKING CR/i.test(full)
              ? "Transfer masuk · "
              : "";
    const text = meaningful.join(" · ").replace(/^\/+/, "").replace(/\s+/g, " ").trim();
    return { description: `${prefix}${text}`.slice(0, 120), rawDetails, possibleSelfTransfer, selfTransferReason };
  }

  return { description: (joined[0] || "Mutasi BCA").slice(0, 120), rawDetails, possibleSelfTransfer, selfTransferReason };
}

function parseHeaderMetadata(allLinesText: string[]) {
  let periodLabel: string | null = null;
  let month = new Date().getMonth() + 1;
  let year = new Date().getFullYear();
  let maskedAccount: string | null = null;
  let accountHolder: string | null = null;
  let currency = "IDR";

  for (let i = 0; i < Math.min(allLinesText.length, 25); i++) {
    const line = allLinesText[i];
    const pMatch = /PERIODE\s*:\s*([A-Z]+)\s+(\d{4})/i.exec(line);
    if (pMatch) {
      const mName = pMatch[1].toUpperCase();
      if (MONTH_MAP[mName]) {
        month = MONTH_MAP[mName];
        year = Number(pMatch[2]);
        periodLabel = `${mName} ${year}`;
      }
    }
    const accMatch = /NO\.\s*REKENING\s*:\s*([\d-]+)/i.exec(line);
    if (accMatch) maskedAccount = maskAccount(accMatch[1]);
    const curMatch = /MATA\s+UANG\s*:\s*([A-Z]{3})/i.exec(line);
    if (curMatch) currency = curMatch[1].toUpperCase();
    if (!accountHolder && /^KCP\s+/i.test(line) && allLinesText[i + 1]) {
      const candidate = allLinesText[i + 1].split(/NO\.\s*REKENING/i)[0].trim();
      if (candidate && !/^CATATAN/i.test(candidate)) accountHolder = candidate;
    }
  }
  return { periodLabel, year, month, maskedAccount, accountHolder, currency };
}

function parseSummaryFooter(allLinesText: string[]) {
  let openingBalance: number | null = null;
  let closingBalance: number | null = null;
  let expectedCrTotal: number | null = null;
  let expectedCrCount: number | null = null;
  let expectedDbTotal: number | null = null;
  let expectedDbCount: number | null = null;

  for (const line of allLinesText) {
    const openM = /^SALDO\s+AWAL\s*:\s*([\d,]+\.\d{2})/i.exec(line);
    if (openM) openingBalance = parseBcaNumber(openM[1])?.value ?? null;

    const closeM = /^SALDO\s+AKHIR\s*:\s*([\d,]+\.\d{2})/i.exec(line);
    if (closeM) closingBalance = parseBcaNumber(closeM[1])?.value ?? null;

    const crM = /^MUTASI\s+CR\s*:\s*([\d,]+\.\d{2})(?:\s+(\d+))?/i.exec(line);
    if (crM) {
      expectedCrTotal = parseBcaNumber(crM[1])?.value ?? null;
      expectedCrCount = crM[2] ? Number(crM[2]) : null;
    }

    const dbM = /^MUTASI\s+DB\s*:\s*([\d,]+\.\d{2})(?:\s+(\d+))?/i.exec(line);
    if (dbM) {
      expectedDbTotal = parseBcaNumber(dbM[1])?.value ?? null;
      expectedDbCount = dbM[2] ? Number(dbM[2]) : null;
    }
  }

  return { openingBalance, closingBalance, expectedCrTotal, expectedCrCount, expectedDbTotal, expectedDbCount };
}

function buildIsoDate(ddmm: string, periodYear: number, periodMonth: number): string {
  const [ddStr, mmStr] = ddmm.split("/");
  const dd = Number(ddStr);
  const mm = Number(mmStr);
  // Tangani kasus lintas tahun (mis. periode Januari 2026 tapi ada tanggal 31/12)
  let yr = periodYear;
  if (periodMonth === 1 && mm === 12) yr -= 1;
  else if (periodMonth === 12 && mm === 1) yr += 1;
  return `${yr}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

function finalizeResult(
  meta: ReturnType<typeof parseHeaderMetadata>,
  summary: ReturnType<typeof parseSummaryFooter>,
  transactions: BcaTransaction[],
  pageCount: number,
): BcaParseResult {
  const warnings: string[] = [];
  if (!meta.periodLabel) {
    warnings.push("Periode bulan/tahun tidak ditemukan di header PDF. Menggunakan tahun berjalan sebagai fallback.");
  }
  if (meta.currency !== "IDR") {
    warnings.push(`Mata uang mutasi terdeteksi ${meta.currency}, sedangkan Kasfolio mencatat dalam IDR.`);
  }
  const roundedCount = transactions.filter((t) => t.roundedCents).length;
  if (roundedCount > 0) {
    warnings.push(`${roundedCount} transaksi memiliki nilai sen dan dibulatkan ke Rupiah terdekat.`);
  }

  const parsedCr = transactions.filter((t) => t.type === "income");
  const parsedDb = transactions.filter((t) => t.type === "expense");
  const parsedCrTotal = parsedCr.reduce((s, t) => s + t.amount, 0);
  const parsedDbTotal = parsedDb.reduce((s, t) => s + t.amount, 0);
  const parsedCrCount = parsedCr.length;
  const parsedDbCount = parsedDb.length;

  const available = summary.expectedCrTotal !== null || summary.expectedDbTotal !== null;
  const crTotalOk = summary.expectedCrTotal === null || Math.abs(parsedCrTotal - summary.expectedCrTotal) <= roundedCount;
  const dbTotalOk = summary.expectedDbTotal === null || Math.abs(parsedDbTotal - summary.expectedDbTotal) <= roundedCount;
  const crCountOk = summary.expectedCrCount === null || parsedCrCount === summary.expectedCrCount;
  const dbCountOk = summary.expectedDbCount === null || parsedDbCount === summary.expectedDbCount;
  const matched = available && crTotalOk && dbTotalOk && crCountOk && dbCountOk;

  if (available && !matched) {
    warnings.push(
      `Ringkasan BCA berbeda dengan hasil baca: terbaca ${parsedCrCount} CR / ${parsedDbCount} DB, ` +
        `ringkasan BCA ${summary.expectedCrCount ?? "?"} CR / ${summary.expectedDbCount ?? "?"} DB. Cek baris di pratinjau.`,
    );
  }

  return {
    periodLabel: meta.periodLabel,
    year: meta.year,
    month: meta.month,
    maskedAccount: meta.maskedAccount,
    accountHolder: meta.accountHolder,
    currency: meta.currency,
    pageCount,
    transactions,
    checksum: {
      available,
      matched,
      openingBalance: summary.openingBalance,
      closingBalance: summary.closingBalance,
      expectedCrTotal: summary.expectedCrTotal,
      expectedCrCount: summary.expectedCrCount,
      expectedDbTotal: summary.expectedDbTotal,
      expectedDbCount: summary.expectedDbCount,
      parsedCrTotal,
      parsedCrCount,
      parsedDbTotal,
      parsedDbCount,
    },
    warnings,
  };
}

/**
 * Parser utama memakai koordinat (x, y) setiap potongan teks PDF per halaman.
 * Sangat akurat karena memisahkan kolom TANGGAL, KETERANGAN, CBG, MUTASI, dan SALDO secara geometris.
 */
export function parseBcaPositionedPages(pages: PdfTextItem[][]): BcaParseResult {
  const allPageLines = pages.map((items) => groupItemsToLines(items));
  const firstPageTexts = (allPageLines[0] ?? []).map(lineText);
  const lastPageTexts = (allPageLines[allPageLines.length - 1] ?? []).map(lineText);

  const meta = parseHeaderMetadata(firstPageTexts);
  const summary = parseSummaryFooter(lastPageTexts);

  type RawEntry = {
    rawDate: string;
    page: number;
    descLines: string[];
    amount: number | null;
    type: "income" | "expense";
    roundedCents: boolean;
    isSaldoAwal: boolean;
  };

  const entries: RawEntry[] = [];
  let current: RawEntry | null = null;

  const flush = () => {
    if (current && !current.isSaldoAwal && current.amount !== null && current.amount > 0) {
      entries.push(current);
    }
    current = null;
  };

  for (let pIdx = 0; pIdx < allPageLines.length; pIdx++) {
    const lines = allPageLines[pIdx];
    const detected = detectColBounds(lines);
    const startIdx = detected ? detected.headerIndex + 1 : 0;
    const cols = detected ? detected.bounds : DEFAULT_COLS;

    for (let i = startIdx; i < lines.length; i++) {
      const items = lines[i];
      const full = lineText(items);
      if (!full) continue;

      if (
        /^Bersambung ke halaman berikut/i.test(full) ||
        /^(SALDO AWAL|MUTASI CR|MUTASI DB|SALDO AKHIR)\s*:/i.test(full)
      ) {
        flush();
        break;
      }

      const dateCol = items.filter((it) => it.x < cols.ketX).map((it) => it.str.trim()).join(" ").trim();
      const ketCol = items
        .filter((it) => it.x >= cols.ketX && it.x < cols.cbgX)
        .map((it) => it.str.trim())
        .filter(Boolean)
        .join(" ")
        .trim();
      const mutasiCol = items
        .filter((it) => it.x >= cols.mutasiX && it.x < cols.saldoX)
        .map((it) => it.str.trim())
        .filter(Boolean)
        .join(" ")
        .trim();

      const dateMatch = /^(\d{2}\/\d{2})$/.exec(dateCol);
      if (dateMatch) {
        flush();
        const isSaldoAwal = /^SALDO\s+AWAL\b/i.test(ketCol);
        let amount: number | null = null;
        let type: "income" | "expense" = "income";
        let roundedCents = false;

        const mAmt = /([\d,]+\.\d{2})\s*(DB|CR)?/i.exec(mutasiCol);
        if (mAmt) {
          const parsed = parseBcaNumber(mAmt[1]);
          if (parsed) {
            amount = parsed.value;
            roundedCents = parsed.rounded;
          }
          if (mAmt[2]?.toUpperCase() === "DB") type = "expense";
        }

        current = {
          rawDate: dateMatch[1],
          page: pIdx + 1,
          descLines: ketCol ? [ketCol] : [],
          amount,
          type,
          roundedCents,
          isSaldoAwal,
        };
      } else if (current) {
        if (ketCol) current.descLines.push(ketCol);
        // Jika nominal kebetulan turun ke baris berikutnya
        if (current.amount === null && mutasiCol) {
          const mAmt = /([\d,]+\.\d{2})\s*(DB|CR)?/i.exec(mutasiCol);
          if (mAmt) {
            const parsed = parseBcaNumber(mAmt[1]);
            if (parsed) {
              current.amount = parsed.value;
              current.roundedCents = parsed.rounded;
            }
            if (mAmt[2]?.toUpperCase() === "DB") current.type = "expense";
          }
        }
      }
    }
    flush();
  }

  const transactions: BcaTransaction[] = entries.map((e) => {
    const cleaned = cleanBcaDescription(e.descLines, meta.accountHolder);
    return {
      date: buildIsoDate(e.rawDate, meta.year, meta.month),
      rawDate: e.rawDate,
      description: cleaned.description,
      rawDetails: cleaned.rawDetails,
      amount: e.amount!,
      type: e.type,
      roundedCents: e.roundedCents,
      possibleSelfTransfer: cleaned.possibleSelfTransfer,
      selfTransferReason: cleaned.selfTransferReason,
      page: e.page,
    };
  });

  return finalizeResult(meta, summary, transactions, pages.length);
}

/**
 * Parser fallback dari teks baris per halaman (berguna bila PDF tidak punya
 * koordinat rapi atau untuk pengujian unit cepat).
 */
export function parseBcaPlainTextPages(pages: string[]): BcaParseResult {
  const pageLines = pages.map((p) => p.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  const meta = parseHeaderMetadata(pageLines[0] ?? []);
  const summary = parseSummaryFooter(pageLines[pageLines.length - 1] ?? []);

  type RawEntry = {
    rawDate: string;
    page: number;
    descLines: string[];
    amount: number | null;
    type: "income" | "expense";
    roundedCents: boolean;
    isSaldoAwal: boolean;
  };

  const entries: RawEntry[] = [];
  let current: RawEntry | null = null;
  const flush = () => {
    if (current && !current.isSaldoAwal && current.amount !== null && current.amount > 0) {
      entries.push(current);
    }
    current = null;
  };

  const amtLineRe = /^(?:(\d{4})\s+)?([\d,]+\.\d{2})(?:\s+(DB|CR))?(?:\s+([\d,]+\.\d{2}))?$/i;

  for (let pIdx = 0; pIdx < pageLines.length; pIdx++) {
    const lines = pageLines[pIdx];
    const hdrIdx = lines.findIndex((l) => /TANGGAL\s+KETERANGAN/i.test(l));
    const startIdx = hdrIdx >= 0 ? hdrIdx + 1 : 0;

    for (let i = startIdx; i < lines.length; i++) {
      const line = lines[i];
      if (/^Bersambung ke halaman berikut/i.test(line) || /^(SALDO AWAL|MUTASI CR|MUTASI DB|SALDO AKHIR)\s*:/i.test(line)) {
        flush();
        break;
      }
      if (/^\d+\s*\/\s*\d+$/.test(line) || /^\d+\s*\/$/.test(line) || /^\d+$/.test(line)) {
        if (!current) continue;
      }

      const startM = /^(\d{2}\/\d{2})\s+(.+)$/.exec(line);
      if (startM) {
        flush();
        const rawDate = startM[1];
        let rest = startM[2].trim();
        const isSaldoAwal = /^SALDO\s+AWAL\b/i.test(rest);
        let amount: number | null = null;
        let type: "income" | "expense" = "income";
        let roundedCents = false;

        if (!isSaldoAwal) {
          // Cek apakah nominal berada di ujung baris yang sama (mis. BIAYA ADM 14,000.00 DB 164,232.67)
          const inlineM = /\s+([\d,]+\.\d{2})(?:\s+(DB|CR))?(?:\s+[\d,]+\.\d{2})?$/i.exec(rest);
          if (inlineM) {
            const parsed = parseBcaNumber(inlineM[1]);
            if (parsed) {
              amount = parsed.value;
              roundedCents = parsed.rounded;
            }
            if (inlineM[2]?.toUpperCase() === "DB") type = "expense";
            rest = rest.slice(0, inlineM.index).trim();
          }
        }

        current = { rawDate, page: pIdx + 1, descLines: rest ? [rest] : [], amount, type, roundedCents, isSaldoAwal };
        continue;
      }

      if (!current) continue;
      const mAmt = amtLineRe.exec(line);
      if (mAmt && current.amount === null) {
        const parsed = parseBcaNumber(mAmt[2]);
        if (parsed) {
          current.amount = parsed.value;
          current.roundedCents = parsed.rounded;
        }
        if (mAmt[3]?.toUpperCase() === "DB") current.type = "expense";
      } else {
        current.descLines.push(line);
      }
    }
    flush();
  }

  const transactions: BcaTransaction[] = entries.map((e) => {
    const cleaned = cleanBcaDescription(e.descLines, meta.accountHolder);
    return {
      date: buildIsoDate(e.rawDate, meta.year, meta.month),
      rawDate: e.rawDate,
      description: cleaned.description,
      rawDetails: cleaned.rawDetails,
      amount: e.amount!,
      type: e.type,
      roundedCents: e.roundedCents,
      possibleSelfTransfer: cleaned.possibleSelfTransfer,
      selfTransferReason: cleaned.selfTransferReason,
      page: e.page,
    };
  });

  return finalizeResult(meta, summary, transactions, pages.length);
}

export const OTHER_BANK_SIGNATURES: Array<{ name: string; re: RegExp }> = [
  { name: "Bank Mandiri / Livin'", re: /\b(?:BANK\s+MANDIRI|LIVIN['’]?\s*BY\s*MANDIRI|MANDIRI\s+ONLINE)\b/i },
  { name: "Bank BRI / BRImo", re: /\b(?:BANK\s+RAKYAT\s+INDONESIA|BANK\s+BRI|BRIMO)\b/i },
  { name: "Bank BNI", re: /\b(?:BANK\s+NEGARA\s+INDONESIA|BANK\s+BNI|BNI\s+MOBILE)\b/i },
  { name: "SeaBank", re: /\bSEABANK\b/i },
  { name: "Bank Jago", re: /\bBANK\s+JAGO\b/i },
  { name: "CIMB Niaga", re: /\b(?:CIMB\s+NIAGA|OCTO\s+MOBILE)\b/i },
  { name: "Bank Permata", re: /\bBANK\s+PERMATA\b/i },
  { name: "OCBC", re: /\bOCBC\s+NISP\b/i },
  { name: "Bank BSI", re: /\bBANK\s+SYARIAH\s+INDONESIA\b/i },
];

/**
 * Validasi ketat apakah dokumen PDF benar-benar e-Statement resmi BCA (bukan bank lain,
 * bukan invoice/struk, dan bukan dokumen acak).
 */
export function validateBcaStatementDocument(
  firstPageLines: string[],
  hasAnyTableHeader: boolean,
): { ok: true } | { ok: false; reason: string } {
  const full = firstPageLines.join("\n");
  if (!full.trim()) {
    return {
      ok: false,
      reason: "Teks PDF kosong. Kemungkinan file ini hasil scan/foto (bukan PDF asli dari myBCA / KlikBCA).",
    };
  }

  for (const bank of OTHER_BANK_SIGNATURES) {
    if (bank.re.test(full) && !/\bREKENING\s+TAHAPAN\b/i.test(full)) {
      return {
        ok: false,
        reason: `File ini terdeteksi sebagai mutasi ${bank.name}, bukan e-Statement BCA. Untuk bank selain BCA, gunakan tab Bulk CSV / Excel.`,
      };
    }
  }

  const hasBcaHeader =
    /\bREKENING\s+(?:TAHAPAN|GIRO)\b/i.test(full) ||
    /\bTAHAPAN\s*(?:XPRESI|GOLD|BCA)?\b/i.test(full) ||
    /\bBCA\b/i.test(full) ||
    (/\bNO\.\s*REKENING\b/i.test(full) && /\bPERIODE\b/i.test(full));

  if (!hasBcaHeader || !hasAnyTableHeader) {
    return {
      ok: false,
      reason:
        "Format file tidak sesuai e-Statement mutasi BCA. Pastikan file adalah PDF mutasi resmi dari myBCA / KlikBCA (memiliki kolom TANGGAL, KETERANGAN, dan MUTASI).",
    };
  }

  return { ok: true };
}

/** Konversi hasil parse PDF BCA menjadi CSV standar Kasfolio siap impor/unduh. */
export function bcaStatementToCsv(
  result: BcaParseResult,
  opts: { excludeSelfTransfers?: boolean } = {},
): string {
  const rows = result.transactions.filter((t) => !(opts.excludeSelfTransfers && t.possibleSelfTransfer));
  const header = ["tanggal", "deskripsi", "nominal", "jenis", "catatan"];
  // Jika dalam 1 e-Statement resmi BCA ada 2+ transaksi sah yang tanggal, deskripsi, nominal, dan jenisnya identik
  // (mis. transfer 2x di hari yang sama ke penerima yang sama), tandai (#2), (#3) agar keduanya masuk
  // tanpa dianggap duplikat dalam file, sekaligus tetap terdeteksi duplikat bila file yang sama di-upload ulang!
  const seen = new Map<string, number>();
  const body = rows.map((t) => {
    const key = `${t.date}|${t.type}|${t.amount}|${t.description.trim().toLowerCase()}`;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    const desc = count > 1 ? `${t.description} (#${count})` : t.description;
    return [
      t.date,
      desc,
      t.amount,
      t.type === "income" ? "pemasukan" : "pengeluaran",
      t.selfTransferReason ? `[Info: ${t.selfTransferReason}] ${t.rawDetails}` : t.rawDetails,
    ];
  });
  return toCsv([header, ...body]);
}
