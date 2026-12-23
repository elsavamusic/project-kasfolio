import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { DB } from "@/db/client";
import { detectBcaChannel, detectStatementBank, normalizeReference, notesWithReference, referenceFromNotes } from "@/lib/bank-source";
import { reviseRow } from "@/lib/import-edit";
import { parseReceiptText } from "@/lib/receipt-parser";
import { parseSeabankCents, parseSeabankPages, seabankStatementToCsv, type StatementItem } from "@/lib/seabank-statement";
import { commitImport, findReceiptDuplicate, previewImport, type PreviewRow } from "@/server/imports";
import { createTransaction, deleteTransaction } from "@/server/transactions";
import { createWallet, getWalletBalance } from "@/server/wallets";
import { createTestUser, setupTestDb } from "./helpers";

/**
 * Tata letak mengikuti PDF Rekening Koran SeaBank asli (posisi kolom, rata kanan, tanggal di tengah blok).
 * Nama, rekening, dan nominalnya karangan.
 */
type Row = { date: string; desc: string[]; out?: string; in?: string; balance: string };

const item = (str: string, x: number, y: number, w = str.length * 5): StatementItem => ({ str, x, y, w });
const rightAligned = (str: string, edge: number, y: number) => item(str, edge - str.length * 5, y);

function tableHeader(y: number): StatementItem[] {
  return [
    item("TANGGAL", 48.5, y, 36), item("TRANSAKSI", 147.9, y, 42.5),
    item("KELUAR", 296.1, y + 0.2, 29.2), item("(IDR)", 327.2, y + 0.2, 15.6),
    item("MASUK", 400.6, y + 0.2, 27.1), item("(IDR)", 429.7, y + 0.2, 15.6),
    item("SALDO AKHIR", 477.2, y + 0.2, 50), item("(IDR)", 529.1, y + 0.2, 15.6),
  ];
}

function tableRows(rows: Row[], startY: number): StatementItem[] {
  const out: StatementItem[] = [];
  let top = startY;
  for (const r of rows) {
    const height = (r.desc.length - 1) * 12.5;
    const mid = top - height / 2;
    r.desc.forEach((d, i) => out.push(item(d, 147.9, top - i * 12.5)));
    out.push(item(r.date, 48.5, mid, 30.6));
    if (r.out) out.push(rightAligned(r.out, 342.9, mid));
    if (r.in) out.push(rightAligned(r.in, 445.3, mid));
    out.push(rightAligned(r.balance, 544.8, mid));
    top -= height + 27;
  }
  return out;
}

const PAGE_1: Row[] = [
  { date: "01 NOV", desc: ["Bunga Tabungan", "Bunga"], in: "65", balance: "1.000.065" },
  { date: "02 NOV", desc: ["ShopeePay BUXX", "SANXXXX", "Pembayaran"], out: "200.000", balance: "800.065" },
  { date: "05 NOV", desc: ["BUDI SANTOSO", "WIJAYA", "BCA 1234567890", "Transfer"], out: "500.000", balance: "300.065" },
];
const PAGE_2: Row[] = [
  { date: "06 NOV", desc: ["TOKO CONTOH", "JAGO 100200300400", "Transfer"], in: "1.366.907", balance: "1.666.972" },
  { date: "06 NOV", desc: ["Biaya Admin", "Biaya"], out: "2.500", balance: "1.664.472" },
  { date: "07 NOV", desc: ["SITI AMINAH", "SeaBank 901000000001", "Transfer"], out: "47.000", balance: "1.617.472" },
];

function statement(opts: { p1?: Row[]; p2?: Row[]; period?: string; out?: string; in?: string } = {}): StatementItem[][] {
  const footer = (p: number) => [item("halaman", 479.9, 42.1), item(String(p), 529, 42.1), item("dr", 538.7, 42.1), item("3", 552.5, 42.1)];
  return [
    [
      item("REKENING KORAN", 459.8, 801.6),
      item("BUDI SANTOSO WIJAYA", 40, 723.8),
      item("NO. REKENING SEABANK: 901000002992", 40, 704.8), item("Hubungi kami", 349.5, 704.8),
      item("cs@seabank.co.id", 397.8, 650),
      item(opts.period ?? "01 NOV 2026 sampai 30 NOV 2026", 219.8, 574.3),
      item("TABUNGAN", 48.5, 512.8, 47.5), rightAligned("1.000.000", 240, 512.8), rightAligned(opts.out ?? "749.500", 343, 512.8),
      rightAligned(opts.in ?? "1.366.972", 445, 512.8), rightAligned("1.617.472", 545, 512.8),
      item("TABUNGAN - RINCIAN TRANSAKSI", 189.2, 433.3),
      ...tableHeader(402.4), ...tableRows(opts.p1 ?? PAGE_1, 375), ...footer(1),
    ],
    [item("REKENING KORAN", 459.8, 801.6), ...tableHeader(726.3), ...tableRows(opts.p2 ?? PAGE_2, 699), ...footer(2)],
    [item("Ketentuan Umum", 48.5, 720), item("PT Bank Seabank Indonesia terdaftar dan diawasi OJK", 48.5, 700), ...footer(3)],
  ];
}

describe("Deteksi bank", () => {
  it("SeaBank dengan lawan transaksi BCA tetap SeaBank, dan sebaliknya", () => {
    expect(detectStatementBank("NO. REKENING SEABANK: 901 ... BCA 1234567890 Transfer")).toBe("seabank");
    expect(detectStatementBank("REKENING TAHAPAN NO. REKENING : 123 TRSF E-BANKING SEABANK BUDI")).toBe("bca");
  });
  it("tidak menebak bila penandanya tidak ada atau bertentangan", () => {
    expect(detectStatementBank("INVOICE Transfer ke BCA atau SeaBank")).toBeNull();
    expect(detectStatementBank("REKENING TAHAPAN cs@seabank.co.id")).toBeNull();
  });
  it("mengenali myBCA dan KlikBCA sebagai BCA", () => {
    expect(detectStatementBank("myBCA e-Statement")).toBe("bca");
    expect(detectStatementBank("KlikBCA Individual")).toBe("bca");
    expect(detectBcaChannel("Dicetak dari KlikBCA")).toBe("KlikBCA");
    expect(detectBcaChannel("myBCA")).toBe("myBCA");
    expect(detectBcaChannel("REKENING TAHAPAN")).toBeNull();
  });
});

describe("Mutasi PDF SeaBank", () => {
  it("membaca tanggal, arah, nominal, saldo, dan cocok dengan ringkasan", () => {
    const r = parseSeabankPages(statement());
    expect(r.checksum).toMatchObject({ available: true, matched: true, parsedCrCount: 2, parsedDbCount: 4 });
    expect(r).toMatchObject({ periodLabel: "NOVEMBER 2026", maskedAccount: "••••2992", accountHolder: "BUDI SANTOSO WIJAYA", warnings: [] });
    expect(r.transactions.map((t) => [t.date, t.description, t.type, t.amount, t.balance])).toEqual([
      ["2026-11-01", "Bunga Tabungan SeaBank", "income", 65, 1_000_065],
      ["2026-11-02", "ShopeePay BUXX SANXXXX", "expense", 200_000, 800_065],
      ["2026-11-05", "Transfer ke BUDI SANTOSO WIJAYA", "expense", 500_000, 300_065],
      ["2026-11-06", "Transfer masuk · TOKO CONTOH", "income", 1_366_907, 1_666_972],
      ["2026-11-06", "Biaya Admin", "expense", 2_500, 1_664_472],
      ["2026-11-07", "Transfer ke SITI AMINAH", "expense", 47_000, 1_617_472],
    ]);
    expect(r.transactions.filter((t) => t.possibleSelfTransfer).map((t) => t.rawDate)).toEqual(["02 NOV", "05 NOV"]);
  });

  it("angka Indonesia dibaca utuh, bentuk aneh ditolak", () => {
    expect(parseSeabankCents("1.000.000")).toBe(100_000_000);
    expect(parseSeabankCents("65")).toBe(6_500);
    expect(parseSeabankCents("1.000,50")).toBe(100_050);
    for (const bad of ["1,000,000", "1.00", "1.0000", "", "12a"]) expect(parseSeabankCents(bad)).toBeNull();
  });

  it("arah yang tidak cocok dengan saldo ditandai, bukan disimpan diam-diam", () => {
    const p2 = PAGE_2.map((r, i) => (i === 0 ? { ...r, in: undefined, out: "1.366.907" } : r));
    const r = parseSeabankPages(statement({ p2 }));
    expect(r.checksum.matched).toBe(false);
    expect(r.transactions.filter((t) => t.doubt)).toHaveLength(1);
    expect(r.transactions[3].doubt).toContain("tidak cocok dengan perubahan saldo");
  });

  it("baris yang hilang ketahuan dari saldo berjalan dan ringkasan", () => {
    const r = parseSeabankPages(statement({ p2: PAGE_2.filter((_, i) => i !== 1) }));
    expect(r.checksum.matched).toBe(false);
    expect(r.transactions[4].doubt).toBeTruthy();
    expect(r.warnings.join(" ")).toContain("belum cocok");
  });

  it("periode lintas tahun memakai tahun yang benar, tanggal di luar periode ditandai", () => {
    const p1 = [{ ...PAGE_1[0], date: "31 DES" }, { ...PAGE_1[1], date: "01 JAN" }, { ...PAGE_1[2], date: "05 MAR" }];
    const r = parseSeabankPages(statement({ p1, period: "15 DES 2026 sampai 14 JAN 2027" }));
    expect(r.transactions.slice(0, 2).map((t) => t.date)).toEqual(["2026-12-31", "2027-01-01"]);
    expect(r.transactions[2]).toMatchObject({ date: "" });
    expect(r.transactions[2].doubt).toContain("di luar periode");
  });
});

const RECEIPT_IN = `© seaBank
Bukti Transaksi
rp 149.309
Dari (o) Toko Contoh
JAGO: **xkxxx%0099
Ke Budi Santoso
© SeaBank: ****++%2992
Jumlah Transfer Rp 149.309
No. Transaksi  20261220JAGBIDJA010002181
19829
Metode Transaksi BI-FAST
Waktu Transaksi 20 Des 2026, 11:35
Catatan

WD1234 payout

Butuh Bantuan?`;
const RECEIPT_OUT = RECEIPT_IN.replace(/Dari[\s\S]*Jumlah/, "Dari Budi Santoso\nSeaBank: ****2992\nKe Siti Aminah\nBCA: ****7804\nJumlah");

describe("Bukti transaksi satuan SeaBank", () => {
  it("rekening SeaBank di baris Ke = uang masuk", () => {
    expect(parseReceiptText(RECEIPT_IN)).toMatchObject({
      valid: true, confidence: "high", bankProvider: "SeaBank", direction: "income", directionCertain: true, reviewNotes: [],
      amount: 149_309, date: "2026-12-20", time: "11:35", beneficiaryName: "Toko Contoh", beneficiaryAccount: "JAGO ••••0099",
      referenceNo: "20261220JAGBIDJA01000218119829", transactionType: "BI-FAST", remarks: "WD1234 payout",
    });
  });
  it("rekening SeaBank di baris Dari = uang keluar, walau tujuannya BCA", () => {
    expect(parseReceiptText(RECEIPT_OUT)).toMatchObject({
      bankProvider: "SeaBank", direction: "expense", directionCertain: true, beneficiaryName: "Siti Aminah", beneficiaryAccount: "BCA ••••7804",
    });
  });
  it("sesama SeaBank: arah tidak ditebak", () => {
    const r = parseReceiptText(RECEIPT_IN.replace("JAGO:", "SeaBank:"));
    expect(r.directionCertain).toBe(false);
    expect(r.reviewNotes?.join(" ")).toContain("Pilih jenisnya");
  });
  it("dua nominal yang berbeda ditandai; tanpa nominal ditolak", () => {
    expect(parseReceiptText(RECEIPT_IN.replace("rp 149.309", "rp 749.309")).reviewNotes?.join(" ")).toContain("terbaca berbeda");
    expect(parseReceiptText(RECEIPT_IN.replace(/rp 149.309/gi, "")).valid).toBe(false);
  });
  it("struk BCA yang mengirim ke SeaBank tetap BCA", () => {
    const r = parseReceiptText("BCA\nTransfer Successful\n07 Dec 2026 13:12:18\nIDR 120,000.00\nBeneficiary Name SITI\nBeneficiary Bank SEABANK\nReference No. 95271");
    expect(r).toMatchObject({ bankProvider: "BCA", amount: 120_000, direction: "expense" });
  });
});

describe("Nomor referensi", () => {
  it("disimpan di catatan dan tahan salah baca O/0", () => {
    const notes = notesWithReference("SeaBank", "2026O1AB");
    expect(notes).toBe("SeaBank | Ref: 2026O1AB");
    expect(referenceFromNotes(notes)).toBe(normalizeReference("202601AB"));
    expect(notesWithReference(notes, "2026O1AB")).toBe(notes);
    expect(referenceFromNotes("Preferensi: x")).toBe("");
  });
  it("karakter lain di nomor referensi tidak memotong nomornya", () => {
    for (const raw of ["#AB_12:34", "AB 12 34", "(AB)1234"]) {
      expect(referenceFromNotes(notesWithReference("SeaBank", raw))).toBe(normalizeReference(raw));
    }
  });
});

describe("Impor SeaBank sampai tersimpan", () => {
  let db: DB;
  let close: () => Promise<void>;
  let u: Awaited<ReturnType<typeof createTestUser>>;
  let w: { id: string };
  beforeAll(async () => ({ db, close } = await setupTestDb()));
  afterAll(async () => close());
  beforeEach(async () => {
    u = await createTestUser(db);
    w = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "SeaBank", walletType: "bank", openingBalance: 1_000_000, openingDate: "2026-10-01" });
  });
  const csv = (opts?: Parameters<typeof statement>[0]) => seabankStatementToCsv(parseSeabankPages(statement(opts)));
  const preview = (text: string, bank: "bca" | "seabank" | undefined = "seabank") => previewImport(db, u.id, { walletId: w.id, text, bank });
  const save = (rows: PreviewRow[]) =>
    commitImport(db, u.id, {
      walletId: w.id, fileName: "seabank.csv",
      rows: rows.filter((r) => r.include).map((r) => ({ date: r.date!, description: r.description, amount: r.amount!, type: r.type!, categoryId: r.categoryId!, notes: r.notes })),
    });

  it("saldo wallet sama dengan saldo akhir di PDF, dan upload ulang semuanya duplikat", async () => {
    const p = await preview(csv());
    expect(p.problems).toEqual([]);
    expect(p.rows.every((r) => r.include)).toBe(true);
    expect(p.rows[3].balance).toBe(1_666_972);
    await save(p.rows);
    expect(await getWalletBalance(db, u.id, w.id)).toBe(1_617_472);
    const again = await preview(csv());
    expect(again.rows.map((r) => r.status)).toEqual(Array(6).fill("duplicate"));
    expect(again.rows.some((r) => r.include)).toBe(false);
  });

  it("baris yang diragukan tidak dicentang dan alasannya tampil", async () => {
    const p2 = PAGE_2.map((r, i) => (i === 0 ? { ...r, in: undefined, out: "1.366.907" } : r));
    const p = await preview(csv({ p2 }));
    expect(p.rows[3]).toMatchObject({ status: "review", include: false, doubtful: true });
    expect(p.rows[3].reasons[0]).toContain("saldo");
  });

  it("transaksi yang sudah dicatat dari bukti satuan ketahuan walau judulnya beda (khusus SeaBank)", async () => {
    await createTransaction(db, u.id, { walletId: w.id, type: "income", amount: 1_366_907, categoryId: u.cat("Gaji", "income"), date: "2026-11-06", description: "Terima dari Toko Contoh" });
    expect((await preview(csv())).rows[3]).toMatchObject({ status: "duplicate", include: false });
    expect((await preview(csv(), "bca")).rows[3].status).not.toBe("duplicate");
  });

  it("referensi sama = duplikat, referensi beda = bukan duplikat walau isinya sama", async () => {
    const file = (ref: string) => `tanggal,deskripsi,nominal,jenis,referensi\n2026-11-06,Transfer A,50.000,pengeluaran,${ref}`;
    await save((await preview(file("ABC001"))).rows);
    expect((await preview(file("ABCO01").replace("Transfer A", "Judul lain"))).rows[0].status).toBe("duplicate");
    expect((await preview(file("ABC002"))).rows[0].status).not.toBe("duplicate");
  });

  it("bukti satuan: referensi sama ditolak, mirip ditanya, yang sudah dihapus boleh dicatat lagi", async () => {
    const tx = await createTransaction(db, u.id, {
      walletId: w.id, type: "income", amount: 149_309, categoryId: u.cat("Gaji", "income"), date: "2026-12-20", time: "11:35", description: "Toko", notes: "Ref: REF1", idempotencyKey: "k1",
    });
    const q = { walletId: w.id, date: "2026-12-20", amount: 149_309, type: "income" as const };
    const find = (extra: object) => findReceiptDuplicate(db, u.id, { ...q, ...extra });
    expect((await find({ reference: "REF1" }))?.kind).toBe("reference");
    expect((await find({}))?.kind).toBe("similar");
    expect(await find({ reference: "REF2" })).toBeNull();
    expect(await find({ type: "expense" })).toBeNull();
    expect(await find({ reference: "REF1", idempotencyKey: "k1" })).toBeNull();
    await deleteTransaction(db, u.id, tx.id);
    expect(await find({ reference: "REF1" })).toBeNull();
  });
});

describe("Koreksi baris pratinjau", () => {
  const row: PreviewRow = {
    line: 2, date: "2026-11-06", description: "Toko", amount: 1000, type: "expense", categoryId: "c1", notes: null, reference: null,
    balance: null, doubtful: false, tags: [], status: "ready", reasons: [], include: true,
  };
  it("mengubah nominal tidak menghapus centang, mengganti jenis mengosongkan kategori", () => {
    expect(reviseRow(row, { amount: null }).include).toBe(true);
    expect(reviseRow(row, { type: "income" }).categoryId).toBeNull();
  });
  it("baris error bisa diselamatkan setelah lengkap, tapi tidak tercentang sendiri", () => {
    const bad: PreviewRow = { ...row, status: "error", date: null, categoryId: null, include: false, reasons: ["Tanggal tidak valid."] };
    const dated = reviseRow(bad, { date: "2026-11-06" });
    expect(dated).toMatchObject({ status: "review", include: false });
    expect(reviseRow(dated, { categoryId: "c1" })).toMatchObject({ status: "ready", include: false });
    expect(reviseRow(bad, { description: "X" }).status).toBe("error");
  });
});
