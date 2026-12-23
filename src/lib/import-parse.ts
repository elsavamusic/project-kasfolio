/**
 * Mengubah isi file CSV menjadi baris impor yang sudah dibersihkan.
 * Bagian ini tidak menyentuh database, jadi mudah dites.
 * Lihat Blueprint 2.4.
 */
import { parseRupiah } from "./money";
import { validYmd } from "./dates";

export type ImportField =
  | "date"
  | "description"
  | "amount"
  | "type"
  | "category"
  | "subcategory"
  | "notes"
  | "tags"
  | "debit"
  | "credit"
  | "reference"
  | "balance"
  | "check"
  | "ignore";

export type ColumnMapping = Record<number, ImportField>;

const HEADER_SYNONYMS: Record<Exclude<ImportField, "ignore">, string[]> = {
  date: ["tanggal", "tgl", "date", "tanggal transaksi", "tgl transaksi", "transaction date", "waktu"],
  description: ["deskripsi", "keterangan", "description", "uraian", "ket", "remark", "berita", "detail"],
  amount: ["nominal", "jumlah", "amount", "mutasi", "nilai", "total"],
  type: ["jenis", "tipe", "type", "db/cr", "dk", "d/k"],
  category: ["kategori", "category"],
  subcategory: ["subkategori", "sub kategori", "subcategory"],
  notes: ["catatan", "notes", "note", "memo"],
  tags: ["tag", "tags", "label"],
  debit: ["debit", "debet", "keluar", "uang keluar", "pengeluaran"],
  reference: ["referensi", "no referensi", "no. referensi", "nomor referensi", "reference", "reference no", "reference id", "ref", "no ref", "no. ref", "id transaksi", "no. transaksi", "no transaksi"],
  balance: ["saldo", "saldo akhir", "balance"],
  check: ["periksa"],
  credit: ["kredit", "credit", "masuk", "uang masuk", "pemasukan"],
};

export function normalizeHeader(h: string): string {
  return h.replace(/^﻿/, "").trim().toLowerCase().replace(/\s+/g, " ").replace(/[_*]/g, " ").trim();
}

/** Tebak pemetaan kolom dari baris judul. */
export function guessMapping(header: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const used = new Set<ImportField>();
  header.forEach((raw, idx) => {
    const h = normalizeHeader(raw);
    for (const [field, names] of Object.entries(HEADER_SYNONYMS) as Array<[ImportField, string[]]>) {
      if (!used.has(field) && names.includes(h)) {
        mapping[idx] = field;
        used.add(field);
        return;
      }
    }
    mapping[idx] = "ignore";
  });
  return mapping;
}

export function mappingProblems(mapping: ColumnMapping): string[] {
  const fields = new Set(Object.values(mapping));
  const problems: string[] = [];
  if (!fields.has("date")) problems.push("Kolom tanggal belum dipetakan.");
  if (!fields.has("description")) problems.push("Kolom deskripsi belum dipetakan.");
  if (!fields.has("amount") && !(fields.has("debit") || fields.has("credit"))) {
    problems.push("Kolom nominal (atau Debit/Kredit) belum dipetakan.");
  }
  const counts = new Map<ImportField, number>();
  for (const f of Object.values(mapping)) if (f !== "ignore") counts.set(f, (counts.get(f) ?? 0) + 1);
  for (const [f, n] of counts) if (n > 1) problems.push(`Kolom "${f}" dipetakan lebih dari sekali.`);
  return problems;
}

/** Tanggal: "2026-11-01", "01/11/2026", "1-11-2026", "01/11/26", boleh diikuti jam. */
export function parseImportDate(raw: string): string | null {
  const s = raw.trim().split(/[ T]/)[0];
  let y: number, m: number, d: number;
  let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(s))) {
    // Format Indonesia: hari/bulan/tahun.
    d = Number(match[1]);
    m = Number(match[2]);
    y = Number(match[3]);
    if (match[3].length === 2) y += 2000;
  } else {
    return null;
  }
  const ok = validYmd(y, m, d);
  if (!ok) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const INCOME_WORDS = ["pemasukan", "income", "masuk", "kredit", "credit", "cr", "k", "in"];
const EXPENSE_WORDS = ["pengeluaran", "expense", "keluar", "debit", "debet", "db", "d", "out"];

export function parseTypeWord(raw: string | undefined): "income" | "expense" | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (INCOME_WORDS.includes(s)) return "income";
  if (EXPENSE_WORDS.includes(s)) return "expense";
  return null;
}

export type ParsedRow = {
  line: number; // nomor baris di file (1 = judul)
  date: string | null;
  description: string;
  amount: number | null;
  type: "income" | "expense" | null;
  categoryName: string | null;
  subcategoryName: string | null;
  notes: string | null;
  /** Nomor referensi bank, bila ada kolomnya. */
  reference: string | null;
  /** Saldo setelah transaksi, hanya untuk ditampilkan. */
  balance: number | null;
  /** Alasan pembaca PDF ragu pada baris ini. */
  doubt: string | null;
  tags: string[];
  errors: string[];
};

/** Ambil nominal + tanda DB/CR dari teks seperti "50,000.00 DB". */
function splitDbCr(raw: string): { text: string; marker: "income" | "expense" | null } {
  const m = /^(.*?)[\s]*(DB|CR|D|K)\.?$/i.exec(raw.trim());
  if (m && /\d/.test(m[1])) {
    const mk = m[2].toUpperCase();
    return { text: m[1], marker: mk === "CR" || mk === "K" ? "income" : "expense" };
  }
  return { text: raw, marker: null };
}

export function parseRows(rows: string[][], mapping: ColumnMapping, hasHeader = true): ParsedRow[] {
  const col = (field: ImportField) => {
    const e = Object.entries(mapping).find(([, f]) => f === field);
    return e ? Number(e[0]) : -1;
  };
  const idx = {
    date: col("date"), description: col("description"), amount: col("amount"), type: col("type"),
    category: col("category"), subcategory: col("subcategory"), notes: col("notes"), tags: col("tags"),
    debit: col("debit"), credit: col("credit"),
    reference: col("reference"), balance: col("balance"), check: col("check"),
  };
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  const body = hasHeader ? rows.slice(1) : rows;

  return body.map((r, n) => {
    const errors: string[] = [];
    const line = n + (hasHeader ? 2 : 1);

    const rawDate = get(r, idx.date);
    const date = rawDate ? parseImportDate(rawDate) : null;
    if (!rawDate) errors.push("Tanggal kosong.");
    else if (!date) errors.push(`Tanggal "${rawDate}" tidak valid.`);

    const description = get(r, idx.description).slice(0, 200);
    if (!description) errors.push("Deskripsi kosong.");

    let amount: number | null = null;
    let type: "income" | "expense" | null = parseTypeWord(get(r, idx.type));

    const debit = get(r, idx.debit);
    const credit = get(r, idx.credit);
    if (idx.amount >= 0 && get(r, idx.amount) !== "") {
      const { text, marker } = splitDbCr(get(r, idx.amount));
      const p = parseRupiah(text, { allowNegative: true });
      if (!p.ok) errors.push(`Nominal: ${p.error}`);
      else {
        amount = Math.abs(p.value);
        if (!type && marker) type = marker;
        if (!type && p.value < 0) type = "expense";
      }
    } else if (debit !== "" || credit !== "") {
      // Mutasi bank: kolom Debit (keluar) dan Kredit (masuk) terpisah.
      const pd = debit ? parseRupiah(debit, { allowZero: true }) : null;
      const pc = credit ? parseRupiah(credit, { allowZero: true }) : null;
      const dv = pd && pd.ok ? pd.value : 0;
      const cv = pc && pc.ok ? pc.value : 0;
      if ((pd && !pd.ok) || (pc && !pc.ok)) errors.push(`Nominal: ${(pd && !pd.ok ? pd.error : (pc as { error: string }).error)}`);
      else if (dv > 0 && cv > 0) errors.push("Debit dan Kredit sama-sama terisi.");
      else if (dv > 0) {
        amount = dv;
        type = type ?? "expense";
      } else if (cv > 0) {
        amount = cv;
        type = type ?? "income";
      } else errors.push("Nominal harus lebih dari 0.");
    } else {
      errors.push("Nominal kosong.");
    }

    const saldo = parseRupiah(get(r, idx.balance), { allowNegative: true, allowZero: true });

    const tags = get(r, idx.tags)
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    return {
      line,
      date,
      description,
      amount,
      type,
      categoryName: get(r, idx.category) || null,
      subcategoryName: get(r, idx.subcategory) || null,
      notes: get(r, idx.notes).slice(0, 1000) || null,
      reference: get(r, idx.reference).slice(0, 100) || null,
      balance: saldo.ok ? saldo.value : null,
      doubt: get(r, idx.check) || null,
      tags,
      errors,
    };
  });
}

/** Normalisasi deskripsi untuk deteksi duplikat. */
export function normalizeDescription(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export type Rule = {
  keyword: string;
  matchType: "contains" | "equals" | "starts_with";
  directionFilter: "any" | "income" | "expense";
  categoryId: string;
  priority: number;
  source: "default" | "user" | "learned";
};

/** Aturan milik user/hasil belajar dicoba lebih dulu daripada aturan bawaan. */
export function matchRule(description: string, type: "income" | "expense" | null, rules: Rule[]): Rule | null {
  const d = description.toLowerCase();
  const order = { learned: 0, user: 1, default: 2 } as const;
  const sorted = [...rules].sort(
    (a, b) => order[a.source] - order[b.source] || a.priority - b.priority || b.keyword.length - a.keyword.length,
  );
  for (const r of sorted) {
    if (type && r.directionFilter !== "any" && r.directionFilter !== type) continue;
    const k = r.keyword.toLowerCase().trim();
    if (!k) continue;
    const hit =
      r.matchType === "equals" ? d.trim() === k : r.matchType === "starts_with" ? d.trim().startsWith(k) : d.includes(k);
    if (hit) return r;
  }
  return null;
}
