import { describe, expect, it } from "vitest";
import {
  bcaStatementToCsv,
  cleanBcaDescription,
  parseBcaPlainTextPages,
  parseBcaPositionedPages,
  validateBcaStatementDocument,
  type PdfTextItem,
} from "@/lib/bca-statement";
import { parseCsv } from "@/lib/csv";

const SAMPLE_PAGE_1 = `
REKENING TAHAPAN
KCP CONTOH JAKARTA
BUDI SANTOSO
NO. REKENING : 1234567890
PERIODE : AGUSTUS 2025
MATA UANG : IDR
TANGGAL KETERANGAN CBG MUTASI SALDO
01/08 SALDO AWAL 1,500,000.50
01/08 TRANSAKSI DEBIT TGL: 01/08
QR 014
00000.00ES TELER SEGAR
20,000.00 DB
01/08 TRSF E-BANKING DB 0108/FTFVA/WS95271
70001/GOPAY TOPUP
-
081234567890
100,000.00 DB
02/08 TRSF E-BANKING CR 0208/PYBCA/WS95051
Gaji Agt 2025
PT CONTOH MAJU
5,000,000.00
03/08 BI-FAST CR BIF TRANSFER DR
484
BUDI SANTOSO
250,000.00
05/08 BIAYA ADM 14,000.00 DB 6,616,000.50
06/08 TARIKAN ATM 06/08 200,000.00 DB 6,416,000.50
SALDO AWAL : 1,500,000.50
MUTASI CR : 5,250,000.00 2
MUTASI DB : 334,000.00 4
SALDO AKHIR : 6,416,000.50
`;

describe("Parser e-Statement PDF BCA", () => {
  it("membaca transaksi, membersihkan deskripsi, deteksi top-up/self-transfer, dan verifikasi checksum 100%", () => {
    const res = parseBcaPlainTextPages([SAMPLE_PAGE_1]);
    expect(res.periodLabel).toBe("AGUSTUS 2025");
    expect(res.year).toBe(2025);
    expect(res.month).toBe(8);
    expect(res.maskedAccount).toBe("••••7890");
    expect(res.transactions).toHaveLength(6);

    // Checksum cocok persis dengan ringkasan BCA (2 CR = 5.250.000, 4 DB = 334.000)
    expect(res.checksum.available).toBe(true);
    expect(res.checksum.matched).toBe(true);
    expect(res.checksum.parsedCrCount).toBe(2);
    expect(res.checksum.parsedCrTotal).toBe(5_250_000);
    expect(res.checksum.parsedDbCount).toBe(4);
    expect(res.checksum.parsedDbTotal).toBe(334_000);

    // Deskripsi bersih & penanda transfer sendiri
    expect(res.transactions[0]).toMatchObject({
      date: "2025-08-01",
      description: "QRIS · ES TELER SEGAR",
      amount: 20_000,
      type: "expense",
      possibleSelfTransfer: false,
    });
    expect(res.transactions[1]).toMatchObject({
      description: "Top Up GOPAY TOPUP",
      amount: 100_000,
      type: "expense",
      possibleSelfTransfer: true,
    });
    expect(res.transactions[2]).toMatchObject({
      date: "2025-08-02",
      amount: 5_000_000,
      type: "income",
    });
    expect(res.transactions[2].description).toContain("Gaji Agt 2025");
    expect(res.transactions[3]).toMatchObject({
      amount: 250_000,
      type: "income",
      possibleSelfTransfer: true,
    });
    expect(res.transactions[4]).toMatchObject({
      description: "Biaya Admin BCA",
      amount: 14_000,
      type: "expense",
    });
    expect(res.transactions[5]).toMatchObject({
      description: "Tarik Tunai ATM",
      amount: 200_000,
      type: "expense",
      possibleSelfTransfer: true,
    });
  });

  it("parser berbasis koordinat (x,y) memisahkan kolom TANGGAL, KETERANGAN, CBG, MUTASI, dan SALDO secara akurat", () => {
    const page: PdfTextItem[] = [
      { str: "PERIODE : AGUSTUS 2025", x: 350, y: 760 },
      { str: "NO. REKENING : 9876543210", x: 350, y: 745 },
      { str: "TANGGAL", x: 40, y: 700 },
      { str: "KETERANGAN", x: 180, y: 700 },
      { str: "CBG", x: 310, y: 700 },
      { str: "MUTASI", x: 410, y: 700 },
      { str: "SALDO", x: 510, y: 700 },
      // Baris SALDO AWAL hanya punya angka di kolom SALDO → wajib dilewati
      { str: "01/08", x: 40, y: 680 },
      { str: "SALDO AWAL", x: 95, y: 680 },
      { str: "1,000,000.00", x: 500, y: 680 },
      // Transaksi Debit multi-baris
      { str: "02/08", x: 40, y: 660 },
      { str: "TRANSAKSI DEBIT", x: 95, y: 660 },
      { str: "TGL: 02/08", x: 195, y: 660 },
      { str: "35,000.00", x: 400, y: 660 },
      { str: "DB", x: 445, y: 660 },
      { str: "965,000.00", x: 500, y: 660 },
      { str: "QR 014", x: 195, y: 648 },
      { str: "00000.00WARUNG KOPI", x: 195, y: 636 },
      // Transaksi Kredit dengan CBG
      { str: "03/08", x: 40, y: 615 },
      { str: "KR OTOMATIS", x: 95, y: 615 },
      { str: "LLG-MANDIRI", x: 195, y: 615 },
      { str: "0938", x: 310, y: 615 },
      { str: "81,200.00", x: 400, y: 615 },
      { str: "1,046,200.00", x: 500, y: 615 },
      // Footer ringkasan BCA
      { str: "MUTASI CR : 81,200.00 1", x: 250, y: 550 },
      { str: "MUTASI DB : 35,000.00 1", x: 250, y: 535 },
    ];

    const res = parseBcaPositionedPages([page]);
    expect(res.transactions).toHaveLength(2);
    expect(res.checksum.matched).toBe(true);
    expect(res.transactions[0]).toMatchObject({
      date: "2025-08-02",
      description: "QRIS · WARUNG KOPI",
      amount: 35_000,
      type: "expense",
    });
    expect(res.transactions[1]).toMatchObject({
      date: "2025-08-03",
      description: "Kredit Otomatis · LLG-MANDIRI",
      amount: 81_200,
      type: "income",
    });
  });

  it("menghasilkan CSV valid dan mendukung opsi kecualikan top-up / tarik tunai", () => {
    const res = parseBcaPlainTextPages([SAMPLE_PAGE_1]);
    const csvAll = bcaStatementToCsv(res, { excludeSelfTransfers: false });
    const parsedAll = parseCsv(csvAll);
    expect(parsedAll).toHaveLength(7); // 1 header + 6 transaksi

    const csvFiltered = bcaStatementToCsv(res, { excludeSelfTransfers: true });
    const parsedFiltered = parseCsv(csvFiltered);
    expect(parsedFiltered).toHaveLength(4); // 1 header + 3 transaksi non-self-transfer
  });

  it("cleanBcaDescription menangani VA Shopee dan transfer pribadi dengan memo", () => {
    const shopee = cleanBcaDescription(["TRSF E-BANKING DB", "1308/FTFVA/WS95271", "12608/SHOPEE", "-", "7780531856"], null);
    expect(shopee.description).toBe("VA · SHOPEE");
    expect(shopee.possibleSelfTransfer).toBe(false);

    const trsf = cleanBcaDescription(["TRSF E-BANKING DB", "0408/FTSCY/WS95271", "100000.00", "jajan", "RINA SARI"], null);
    expect(trsf.description).toBe("Transfer ke jajan · RINA SARI");
  });

  it("menolak dokumen non-BCA (bank lain, invoice, atau scan kosong)", () => {
    const mandiri = validateBcaStatementDocument(["BANK MANDIRI", "e-Statement Livin' by Mandiri", "TANGGAL KETERANGAN MUTASI"], true);
    expect(mandiri.ok).toBe(false);
    if (!mandiri.ok) expect(mandiri.reason).toContain("Mandiri");

    const invoice = validateBcaStatementDocument(["INVOICE #2026-001", "Total Bayar Rp500.000"], false);
    expect(invoice.ok).toBe(false);

    const emptyScan = validateBcaStatementDocument([], false);
    expect(emptyScan.ok).toBe(false);

    const validBca = validateBcaStatementDocument(["REKENING TAHAPAN", "PERIODE : AGUSTUS 2025", "NO. REKENING : 1234567890"], true);
    expect(validBca.ok).toBe(true);
  });

  it("membedakan 2 transaksi identik sah di hari yang sama dengan (#2) saat ekspor CSV agar keduanya tidak dianggap duplikat", () => {
    const sameDaySample = `
REKENING TAHAPAN
PERIODE : AGUSTUS 2025
TANGGAL KETERANGAN CBG MUTASI SALDO
25/08 TRSF E-BANKING DB 2508/FTSCY/WS95271
TOKO MAJU
16,000.00 DB
25/08 TRSF E-BANKING DB 2508/FTSCY/WS95271
TOKO MAJU
16,000.00 DB
MUTASI DB : 32,000.00 2
`;
    const res = parseBcaPlainTextPages([sameDaySample]);
    expect(res.transactions).toHaveLength(2);
    const csv = bcaStatementToCsv(res);
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(3); // header + 2 rows
    expect(rows[1][1]).toBe("Transfer ke TOKO MAJU");
    expect(rows[2][1]).toBe("Transfer ke TOKO MAJU (#2)");
  });
});
