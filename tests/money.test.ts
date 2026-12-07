import { describe, expect, it } from "vitest";
import { formatNominalInput, formatRupiah, parseRupiah } from "@/lib/money";

const ok = (input: unknown, opts = {}) => {
  const r = parseRupiah(input, opts);
  if (!r.ok) throw new Error(`${String(input)} → ${r.error}`);
  return r.value;
};
const err = (input: unknown, opts = {}) => {
  const r = parseRupiah(input, opts);
  if (r.ok) throw new Error(`${String(input)} seharusnya ditolak, dapat ${r.value}`);
  return r.error;
};

describe("Validasi nominal (bagian 1 TEST-CASES)", () => {
  it("TC-001 angka biasa", () => expect(ok("25000")).toBe(25000));
  it("TC-002 titik, koma, Rp", () => {
    for (const s of ["25.000", "25,000", "Rp25.000", "Rp 25.000", "rp. 25.000", " 25000 "]) expect(ok(s)).toBe(25000);
  });
  it("TC-003 singkatan rb/jt", () => {
    expect(ok("25rb")).toBe(25000);
    expect(ok("25 ribu")).toBe(25000);
    expect(ok("1,5jt")).toBe(1500000);
    expect(ok("1.5jt")).toBe(1500000);
    expect(ok("2jt")).toBe(2000000);
    expect(ok("2 juta")).toBe(2000000);
    expect(ok("10k")).toBe(10000);
  });
  it("TC-004 gaya bank", () => {
    expect(ok("Rp 1.250.000,00")).toBe(1250000);
    expect(ok("50,000.00")).toBe(50000);
    expect(ok("1,250,000")).toBe(1250000);
    expect(ok("1.250.000")).toBe(1250000);
  });
  it("TC-005 batas atas diterima", () => expect(ok("999999999999")).toBe(999999999999));
  it("TC-006 kosong ditolak", () => {
    expect(err("")).toMatch(/wajib/);
    expect(err("   ")).toMatch(/wajib/);
    expect(err(undefined)).toMatch(/wajib/);
    expect(err(null)).toMatch(/wajib/);
  });
  it("TC-007 nol ditolak", () => {
    expect(err("0")).toMatch(/lebih dari 0/);
    expect(err("Rp0")).toMatch(/lebih dari 0/);
    expect(err(0)).toMatch(/lebih dari 0/);
  });
  it("TC-008 negatif ditolak di form", () => {
    expect(err("-5000")).toMatch(/negatif/);
    expect(err(-5000)).toMatch(/negatif/);
  });
  it("TC-009 lebih dari batas ditolak", () => {
    expect(err("1000000000000")).toMatch(/terlalu besar/);
    expect(err("1.000.000.000.000")).toMatch(/terlalu besar/);
    expect(err("99999999999999999999999")).toMatch(/terlalu besar/);
  });
  it("TC-010 format aneh ditolak", () => {
    for (const s of ["abc", "12a", "1.2.3,4,5", "1,2,3", "..", "Rp", "1e5", "0x10", "25.00.0"]) err(s);
  });
  it("TC-011 sen ditolak, ,00 diterima", () => {
    expect(err("25000,50")).toMatch(/sen/);
    expect(ok("25000,00")).toBe(25000);
  });
  it("TC-012 tipe data aneh dari server ditolak", () => {
    err(25000.5);
    err(NaN);
    err(Infinity);
    err({});
    err([25000]);
    err(true);
  });
  it("minus diizinkan bila diminta (saldo awal kartu kredit / impor)", () => {
    expect(ok("-2.000.000", { allowNegative: true })).toBe(-2000000);
    expect(ok("(5.000)", { allowNegative: true })).toBe(-5000);
    expect(ok("Rp -5.000", { allowNegative: true })).toBe(-5000);
  });
  it("format rupiah", () => {
    expect(formatRupiah(1250000)).toBe("Rp1.250.000");
    expect(formatRupiah(-5000)).toBe("−Rp5.000");
    expect(formatRupiah(5000, { sign: true })).toBe("+Rp5.000");
    expect(formatRupiah(0)).toBe("Rp0");
  });
  it("formatNominalInput memberi titik pemisah ribuan saat mengetik (2000 → 2.000, 20000 → 20.000)", () => {
    expect(formatNominalInput("2000")).toBe("2.000");
    expect(formatNominalInput("20000")).toBe("20.000");
    expect(formatNominalInput("120000")).toBe("120.000");
    expect(formatNominalInput("7500000")).toBe("7.500.000");
    expect(formatNominalInput("00025000")).toBe("25.000");
    expect(formatNominalInput("-500000", { allowNegative: true })).toBe("-500.000");
    expect(formatNominalInput("")).toBe("");
  });
});
