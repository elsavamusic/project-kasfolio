import { describe, expect, it } from "vitest";
import { buildStructuredReceiptSummary, parseReceiptMoney, parseReceiptText } from "@/lib/receipt-parser";

const SAMPLE_MYBCA = `
BCA
Transfer Successful
07 Dec 2026 13:12:18
IDR 120,000.00
Beneficiary Name SITI AMINAH
Beneficiary Account 291-307-2804
Transaction Type Transfer to BCA
Account
Transfer Currency IDR - Indonesian
Rupiah
Source of Fund 531-0** - **89
Source Currency IDR - Indonesian
Rupiah
Transfer Amount IDR 120,000.00
Remarks Uang bulanan
Reference No. 95271202612071312
18078TRF18523084
68
`;

describe("Parser Struk / Bukti Transfer Satuan", () => {
  it("membaca struk myBCA lengkap termasuk nominal, tanggal/jam, penerima, rekening, jenis, sumber dana & ref 3 baris", () => {
    const res = parseReceiptText(SAMPLE_MYBCA);
    expect(res.valid).toBe(true);
    expect(res.confidence).toBe("high");
    expect(res.bankProvider).toBe("BCA");
    expect(res.direction).toBe("expense");
    expect(res.amount).toBe(120_000);
    expect(res.date).toBe("2026-12-07");
    expect(res.time).toBe("13:12");
    expect(res.beneficiaryName).toBe("SITI AMINAH");
    expect(res.beneficiaryAccount).toBe("291-307-2804");
    expect(res.transactionType).toBe("Transfer to BCA Account");
    expect(res.sourceOfFund).toBe("531-0**-**89");
    expect(res.remarks).toBe("Uang bulanan");
    expect(res.referenceNo).toBe("9527120261207131218078TRF1852308468");
  });

  it("membaca format Bahasa Indonesia (Rp 75.500, tanggal DD/MM/YYYY, QRIS)", () => {
    const text = `
Pembayaran QRIS Berhasil
05/12/2026 19:30 WIB
Total Bayar Rp 75.500
Merchant WARUNG KOPI NUSANTARA
No. Referensi QR202612050091
`;
    const res = parseReceiptText(text);
    expect(res.valid).toBe(true);
    expect(res.amount).toBe(75_500);
    expect(res.date).toBe("2026-12-05");
    expect(res.time).toBe("19:30");
    expect(res.beneficiaryName).toBe("WARUNG KOPI NUSANTARA");
    expect(res.referenceNo).toBe("QR202612050091");
  });

  it("menolak gambar/teks acak yang bukan bukti transfer atau tanpa nominal", () => {
    const randomPhoto = parseReceiptText("Selamat pagi semuanya! Foto liburan di Bandung.");
    expect(randomPhoto.valid).toBe(false);
    expect(randomPhoto.errorReason).toBeTruthy();

    const empty = parseReceiptText("   ");
    expect(empty.valid).toBe(false);
  });

  it("membuat teks ringkasan & goals otomatis dari alokasi gaji", () => {
    const out = buildStructuredReceiptSummary({
      direction: "expense",
      amount: 120_000,
      date: "2026-12-07",
      time: "13:12",
      beneficiaryName: "SITI AMINAH",
      beneficiaryAccount: "291-307-2804",
      transactionType: "Transfer to BCA Account",
      sourceOfFund: "531-0**-**89",
      referenceNo: "9527120261207",
      fundingSource: "Dari Gaji Bulanan",
      goalPurpose: "Keluarga / Orang Tua",
    });
    expect(out.description).toBe("Transfer ke SITI AMINAH (Keluarga / Orang Tua)");
    expect(out.notes).toContain("Penerima: SITI AMINAH (291-307-2804)");
    expect(out.notes).toContain("Peruntukan / Goals: Dari Gaji Bulanan → Keluarga / Orang Tua");
    expect(out.shareText).toContain("-Rp120.000");
    expect(out.shareText).toContain("Dari Gaji Bulanan → Keluarga / Orang Tua");
  });

  it("parseReceiptMoney menangani IDR koma/titik dan format Rupiah Indonesia", () => {
    expect(parseReceiptMoney("120,000.00")).toBe(120_000);
    expect(parseReceiptMoney("1.250.000")).toBe(1_250_000);
    expect(parseReceiptMoney("85.000,00")).toBe(85_000);
  });
});
