/**
 * Waktu disimpan dalam UTC, ditampilkan sesuai zona waktu user (default WIB).
 * "Bulan ini" dihitung berdasarkan zona waktu user (Blueprint F.1 poin 3).
 */
export const DEFAULT_TZ = "Asia/Jakarta";

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function partsInTz(instant: Date, tz: string): Parts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const out: Record<string, number> = {};
  for (const p of fmt.formatToParts(instant)) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
  };
}

/** Selisih (ms) antara jam lokal di `tz` dan UTC pada saat `instant`. */
function offsetMs(instant: Date, tz: string): number {
  const p = partsInTz(instant, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Jam lokal (di zona `tz`) → waktu UTC. */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, tz: string): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  let result = guess - offsetMs(new Date(guess), tz);
  // Hitung ulang sekali untuk zona yang memakai jam musim panas.
  result = guess - offsetMs(new Date(result), tz);
  return new Date(result);
}

/** Cek tanggal "YYYY-MM-DD" benar-benar ada di kalender. */
export function parseIsoDate(s: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  return validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
}

export function validYmd(year: number, month: number, day: number) {
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1) return null;
  const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > dim) return null;
  return { year, month, day };
}

/** "2026-11-30" + "23:30" di zona `tz` → Date UTC. */
export function localDateTimeToUtc(dateStr: string, timeStr: string | undefined, tz: string): Date | null {
  const d = parseIsoDate(dateStr);
  if (!d) return null;
  let hour = 12;
  let minute = 0;
  if (timeStr && timeStr.trim() !== "") {
    const m = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
    if (!m) return null;
    hour = Number(m[1]);
    minute = Number(m[2]);
    if (hour > 23 || minute > 59) return null;
  }
  return zonedToUtc(d.year, d.month, d.day, hour, minute, tz);
}

/** Date UTC → "YYYY-MM-DD" di zona `tz`. */
export function toLocalDateString(instant: Date, tz: string): string {
  const p = partsInTz(instant, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Date UTC → "HH:mm" di zona `tz`. */
export function toLocalTimeString(instant: Date, tz: string): string {
  const p = partsInTz(instant, tz);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

/** Awal hari lokal → UTC. */
export function startOfLocalDay(dateStr: string, tz: string): Date | null {
  const d = parseIsoDate(dateStr);
  return d ? zonedToUtc(d.year, d.month, d.day, 0, 0, tz) : null;
}

/** Rentang [awal, akhir) satu bulan di zona `tz`. month 1–12. */
export function monthRange(year: number, month: number, tz: string): { start: Date; end: Date } {
  const start = zonedToUtc(year, month, 1, 0, 0, tz);
  const ny = month === 12 ? year + 1 : year;
  const nm = month === 12 ? 1 : month + 1;
  const end = zonedToUtc(ny, nm, 1, 0, 0, tz);
  return { start, end };
}

/** Bulan berjalan di zona `tz`. */
export function currentMonth(tz: string, now = new Date()): { year: number; month: number } {
  const p = partsInTz(now, tz);
  return { year: p.year, month: p.month };
}

/** Rentang dari tanggal awal s/d tanggal akhir (inklusif) di zona `tz`. */
export function localDateRange(from: string, to: string, tz: string): { start: Date; end: Date } | null {
  const a = parseIsoDate(from);
  const b = parseIsoDate(to);
  if (!a || !b) return null;
  const start = zonedToUtc(a.year, a.month, a.day, 0, 0, tz);
  const endDay = new Date(Date.UTC(b.year, b.month - 1, b.day + 1));
  const end = zonedToUtc(endDay.getUTCFullYear(), endDay.getUTCMonth() + 1, endDay.getUTCDate(), 0, 0, tz);
  return { start, end };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function formatDateId(instant: Date, tz: string, withYear = true): string {
  const p = partsInTz(instant, tz);
  return `${p.day} ${MONTHS[p.month - 1]}${withYear ? " " + p.year : ""}`;
}

export function monthName(month: number): string {
  return MONTHS_LONG[month - 1];
}
