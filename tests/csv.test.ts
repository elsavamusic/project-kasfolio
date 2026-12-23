import { describe, expect, it } from "vitest";
import { escapeCsvCell, parseCsv, toCsv } from "@/lib/csv";
import { guessMapping, mappingProblems, matchRule, parseImportDate, parseRows, type Rule } from "@/lib/import-parse";

describe("CSV dan parsing impor", () => {
  it("TC-179 titik koma", () => {
    expect(parseCsv("a;b;c\n1;2;3")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
  });
  it("TC-180 koma di dalam tanda kutip + kutip ganda", () => {
    expect(parseCsv('tanggal,deskripsi\n2026-11-01,"Makan, minum ""enak"""')).toEqual([
      ["tanggal", "deskripsi"],
      ["2026-11-01", 'Makan, minum "enak"'],
    ]);
  });
  it("TC-187 BOM dan CRLF", () => {
    expect(parseCsv("﻿tanggal,nominal\r\n2026-11-01,5000\r\n")).toEqual([["tanggal", "nominal"], ["2026-11-01", "5000"]]);
  });
  it("baris kosong dibuang, baris baru di dalam kutip", () => {
    expect(parseCsv('a,b\n\n"x\ny",2\n\n')).toEqual([["a", "b"], ["x\ny", "2"]]);
  });
  it("TC-176/177 tanggal campur dan tidak valid", () => {
    expect(parseImportDate("01/11/2026")).toBe("2026-11-01");
    expect(parseImportDate("2026-11-01")).toBe("2026-11-01");
    expect(parseImportDate("1-11-2026")).toBe("2026-11-01");
    expect(parseImportDate("01/11/26")).toBe("2026-11-01");
    expect(parseImportDate("2026-11-01 13:45:00")).toBe("2026-11-01");
    expect(parseImportDate("31/02/2026")).toBeNull();
    expect(parseImportDate("2026-13-01")).toBeNull();
    expect(parseImportDate("besok")).toBeNull();
  });
  it("tebak pemetaan kolom template dan mutasi", () => {
    const m = guessMapping(["Tanggal", "Deskripsi", "Nominal", "Jenis", "Kategori"]);
    expect(Object.values(m)).toEqual(["date", "description", "amount", "type", "category"]);
    const bank = guessMapping(["Tgl", "Keterangan", "Debit", "Kredit", "Saldo"]);
    expect(Object.values(bank)).toEqual(["date", "description", "debit", "credit", "balance"]);
  });
  it("TC-183 kolom wajib tidak ada", () => {
    expect(mappingProblems(guessMapping(["foo", "bar"])).length).toBeGreaterThan(0);
  });
  it("TC-170 debit = pengeluaran, kredit = pemasukan", () => {
    const rows = parseCsv("Tgl,Keterangan,Debit,Kredit\n01/11/2026,Belanja,50.000,\n02/11/2026,Gaji,,8.000.000");
    const p = parseRows(rows, guessMapping(rows[0]));
    expect(p[0]).toMatchObject({ type: "expense", amount: 50000, errors: [] });
    expect(p[1]).toMatchObject({ type: "income", amount: 8000000, errors: [] });
  });
  it("TC-171 DB/CR, TC-172 minus", () => {
    const rows = parseCsv("tanggal,deskripsi,nominal\n2026-11-01,A,\"50,000.00 DB\"\n2026-11-01,B,\"1,000.00 CR\"\n2026-11-01,C,-7000");
    const p = parseRows(rows, guessMapping(rows[0]));
    expect(p.map((r) => [r.type, r.amount])).toEqual([["expense", 50000], ["income", 1000], ["expense", 7000]]);
  });
  it("TC-162 baris error diberi alasan", () => {
    const rows = parseCsv("tanggal,deskripsi,nominal\n2026-02-31,A,1000\n2026-11-01,B,0\n2026-11-01,C,abc\n2026-11-01,D,5000");
    const p = parseRows(rows, guessMapping(rows[0]));
    expect(p.slice(0, 3).every((r) => r.errors.length > 0)).toBe(true);
    expect(p[3].errors).toEqual([]);
    expect(p[0].line).toBe(2);
  });
  it("aturan kata kunci: learned > user > default, filter arah", () => {
    const rules: Rule[] = [
      { keyword: "grab", matchType: "contains", directionFilter: "expense", categoryId: "transport", priority: 100, source: "default" },
      { keyword: "grab food", matchType: "contains", directionFilter: "any", categoryId: "makan", priority: 10, source: "learned" },
    ];
    expect(matchRule("GRAB* A-12345", "expense", rules)?.categoryId).toBe("transport");
    expect(matchRule("GRAB FOOD sate", "expense", rules)?.categoryId).toBe("makan");
    expect(matchRule("GRAB refund", "income", rules)).toBeNull();
  });
  it("ekspor CSV: kutip RFC 4180, cegah formula injection, angka tetap angka", () => {
    expect(escapeCsvCell("Halo, dunia")).toBe('"Halo, dunia"');
    expect(escapeCsvCell('Kopi "enak"')).toBe('"Kopi ""enak"""');
    expect(escapeCsvCell("=SUM(A1:A10)")).toBe("'=SUM(A1:A10)");
    expect(escapeCsvCell("+cmd|'/C calc'!A0")).toBe("'+cmd|'/C calc'!A0");
    expect(escapeCsvCell("-100+1")).toBe("'-100+1");
    expect(escapeCsvCell("@evil")).toBe("'@evil");
    expect(escapeCsvCell(-25000)).toBe("-25000");
    expect(escapeCsvCell(null)).toBe("");

    const out = toCsv([
      ["Tanggal", "Nominal", "Deskripsi"],
      ["2026-12-07", -25000, 'Makan, "warteg"'],
    ]);
    expect(parseCsv(out)).toEqual([
      ["Tanggal", "Nominal", "Deskripsi"],
      ["2026-12-07", "-25000", 'Makan, "warteg"'],
    ]);
  });
});
