import { describe, expect, it } from "vitest";
import {
  easeOutQuinticBezier,
  financialColors,
  getFinancialColor,
  getFinancialTone,
  getTransactionTypeColor,
} from "../src/lib/financial-colors";

describe("Global Financial Color System", () => {
  it("menggunakan palet warna standar global (#16A36A, #DC3545, #2563EB, #64748B)", () => {
    expect(financialColors.green.hex).toBe("#16A36A");
    expect(financialColors.red.hex).toBe("#DC3545");
    expect(financialColors.blue.hex).toBe("#2563EB");
    expect(financialColors.neutral.hex).toBe("#64748B");
  });

  it("memisahkan warna Transaction Type dari tanda nilai angka", () => {
    // Pemasukan & Profit selalu hijau
    expect(getFinancialTone("income", 500_000)).toBe("green");
    expect(getFinancialTone("income", 0)).toBe("green");
    expect(getFinancialTone("profit", 500_000)).toBe("green");

    // Pengeluaran & Loss selalu merah
    expect(getFinancialTone("expense", 500_000)).toBe("red");
    expect(getFinancialTone("expense", 0)).toBe("red");
    expect(getFinancialTone("loss", 500_000)).toBe("red");

    // Transfer selalu biru
    expect(getFinancialTone("transfer", 500_000)).toBe("blue");
    expect(getFinancialTone("transfer", -500_000)).toBe("blue");

    // Informasi netral selalu abu-abu
    expect(getFinancialTone("neutral", 500_000)).toBe("neutral");
  });

  it("mewarnai Financial Balance sesuai kondisi saldo (positif hijau, negatif merah, nol abu-abu)", () => {
    expect(getFinancialColor("balance", 500_000).hex).toBe("#16A36A");
    expect(getFinancialColor("balance", -500_000).hex).toBe("#DC3545");
    expect(getFinancialColor("balance", 0).hex).toBe("#64748B");
  });

  it("memetakan tipe transaksi database ke warna finansial yang konsisten", () => {
    expect(getTransactionTypeColor("income", 100_000).hex).toBe("#16A36A");
    expect(getTransactionTypeColor("expense", -100_000).hex).toBe("#DC3545");
    expect(getTransactionTypeColor("transfer_in", 100_000).hex).toBe("#2563EB");
    expect(getTransactionTypeColor("transfer_out", -100_000).hex).toBe("#2563EB");
    expect(getTransactionTypeColor("adjustment", 50_000).hex).toBe("#64748B");
    expect(getTransactionTypeColor("opening", 500_000).hex).toBe("#64748B");
    expect(getTransactionTypeColor("refund", 50_000).hex).toBe("#16A36A");
    expect(getTransactionTypeColor("refund", -50_000).hex).toBe("#DC3545");
  });

  it("kurva cubic-bezier(0.22, 1, 0.36, 1) monoton, halus, dan tanpa bounce/overshoot", () => {
    expect(easeOutQuinticBezier(0)).toBe(0);
    expect(easeOutQuinticBezier(1)).toBe(1);

    let prev = 0;
    for (let i = 1; i <= 50; i++) {
      const t = i / 50;
      const y = easeOutQuinticBezier(t);
      expect(y).toBeGreaterThanOrEqual(prev);
      expect(y).toBeLessThanOrEqual(1);
      prev = y;
    }
    // Fase akhir melambat halus (slow-motion ease-out)
    expect(easeOutQuinticBezier(0.5)).toBeGreaterThan(0.8);
  });
});
