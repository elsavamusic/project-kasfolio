/** Kesalahan yang aman ditampilkan ke user (pesan dalam Bahasa Indonesia). */
export type AppErrorCode = "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "FORBIDDEN" | "UNAUTHORIZED";

export class AppError extends Error {
  constructor(
    public code: AppErrorCode,
    message: string,
    public field?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what = "Data") => new AppError("NOT_FOUND", `${what} tidak ditemukan.`);
export const invalid = (message: string, field?: string) => new AppError("VALIDATION", message, field);
export const conflict = (message: string) => new AppError("CONFLICT", message);

/** Kode error Postgres untuk pelanggaran unique. */
export function isUniqueViolation(err: unknown): boolean {
  let e: unknown = err;
  for (let i = 0; i < 4 && e; i++) {
    if (typeof e === "object" && e !== null && (e as { code?: string }).code === "23505") return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}
