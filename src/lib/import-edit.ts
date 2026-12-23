import type { PreviewRow } from "@/server/imports";

export type RowPatch = Partial<Pick<PreviewRow, "date" | "description" | "amount" | "type" | "categoryId">>;

/** Terapkan koreksi pengguna pada satu baris pratinjau, lalu tentukan ulang apakah baris itu sudah lengkap. */
export function reviseRow(row: PreviewRow, patch: RowPatch): PreviewRow {
  const next: PreviewRow = { ...row, ...patch };
  if (patch.type !== undefined && patch.type !== row.type) next.categoryId = null;

  const complete = !!next.date && next.description.trim() !== "" && !!next.amount && !!next.type;
  if (row.status === "error") {
    if (!complete) return { ...next, include: false };
    // Baris yang tadinya gagal dibaca: setelah dikoreksi masih harus dicentang sendiri oleh pengguna.
    return { ...next, status: next.categoryId ? "ready" : "review", reasons: next.categoryId ? [] : ["Pilih kategorinya."] };
  }
  // Baris belum lengkap dibiarkan tercentang supaya tidak hilang diam-diam; tombol Lanjut yang menahannya.
  if (complete && row.status === "review" && !row.doubtful && patch.categoryId) next.status = "ready";
  return next;
}
