import { describe, expect, it } from "vitest";
import { localDateRange, localDateTimeToUtc, monthRange, parseIsoDate, toLocalDateString } from "@/lib/dates";

describe("Zona waktu (TC-062, TC-063)", () => {
  it("23:30 WIB 30 Nov tetap November", () => {
    const at = localDateTimeToUtc("2026-11-30", "23:30", "Asia/Jakarta")!;
    expect(at.toISOString()).toBe("2026-11-30T16:30:00.000Z");
    const nov = monthRange(2026, 11, "Asia/Jakarta");
    expect(at >= nov.start && at < nov.end).toBe(true);
  });
  it("00:30 WIB 1 Des masuk Desember", () => {
    const at = localDateTimeToUtc("2026-12-01", "00:30", "Asia/Jakarta")!;
    expect(at.toISOString()).toBe("2026-11-30T17:30:00.000Z");
    const dec = monthRange(2026, 12, "Asia/Jakarta");
    expect(at >= dec.start && at < dec.end).toBe(true);
    expect(toLocalDateString(at, "Asia/Jakarta")).toBe("2026-12-01");
  });
  it("batas bulan WIB = 17:00 UTC hari sebelumnya", () => {
    const r = monthRange(2026, 12, "Asia/Jakarta");
    expect(r.start.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(r.end.toISOString()).toBe("2026-12-31T17:00:00.000Z");
  });
  it("zona lain (WITA) bergeser", () => {
    const at = localDateTimeToUtc("2026-11-30", "23:30", "Asia/Makassar")!;
    expect(at.toISOString()).toBe("2026-11-30T15:30:00.000Z");
  });
  it("tanggal tidak valid ditolak", () => {
    expect(parseIsoDate("2026-02-31")).toBeNull();
    expect(parseIsoDate("2026-13-01")).toBeNull();
    expect(parseIsoDate("2028-02-29")).not.toBeNull();
    expect(localDateTimeToUtc("2026-11-01", "25:00", "Asia/Jakarta")).toBeNull();
  });
  it("rentang tanggal inklusif", () => {
    const r = localDateRange("2026-11-01", "2026-11-30", "Asia/Jakarta")!;
    expect(r.start.toISOString()).toBe("2026-10-31T17:00:00.000Z");
    expect(r.end.toISOString()).toBe("2026-11-30T17:00:00.000Z");
  });
});
