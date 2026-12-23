import { describe, expect, it } from "vitest";
import { parseOccurred } from "@/server/transactions";

const TZ = "Asia/Jakarta";
const pagi = new Date("2026-12-23T02:05:00Z"); // 09:05 WIB

describe("parseOccurred tanpa jam (refund & pembayaran hutang)", () => {
  it("hari ini di pagi hari langsung tercatat, bukan terjadwal", () => {
    expect(parseOccurred("2026-12-23", "", TZ, pagi)).toEqual({ at: pagi, status: "cleared" });
    expect(parseOccurred("2026-12-23", undefined, TZ, pagi).status).toBe("cleared");
  });
  it("tanggal lain tetap memakai pukul 12:00", () => {
    expect(parseOccurred("2026-12-22", "", TZ, pagi).at.toISOString()).toBe("2026-12-22T05:00:00.000Z");
    expect(parseOccurred("2026-12-24", "", TZ, pagi).status).toBe("pending");
  });
  it("jam yang diisi user tetap dipakai", () => {
    expect(parseOccurred("2026-12-23", "12:00", TZ, pagi).status).toBe("pending");
  });
});
