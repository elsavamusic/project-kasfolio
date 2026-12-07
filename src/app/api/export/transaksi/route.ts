import { NextRequest, NextResponse } from "next/server";
import { toCsv } from "@/lib/csv";
import { toLocalDateString, toLocalTimeString } from "@/lib/dates";
import { getDb } from "@/db/client";
import { listMemberships } from "@/server/access";
import { getSessionUser } from "@/server/auth";
import { listTransactions, type TxFilter } from "@/server/transactions";
import { getUserTimezone } from "@/server/wallets";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer_in: "Transfer masuk",
  transfer_out: "Transfer keluar",
  refund: "Refund",
  adjustment: "Penyesuaian",
};

/**
 * Ekspor transaksi milik user yang sedang login ke CSV (UTF-8 BOM, aman dibuka di Excel).
 * Mendukung filter yang sama dengan halaman /transaksi.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Harus login." }, { status: 401 });
  }
  const db = await getDb();
  const sp = req.nextUrl.searchParams;
  const memberships = await listMemberships(db, user.id);
  const ws = memberships.find((m) => m.workspaceId === sp.get("ws"))?.workspaceId;
  const filter: TxFilter = {
    workspaceId: ws,
    q: sp.get("q") || undefined,
    walletId: sp.get("wallet") || undefined,
    categoryId: sp.get("kategori") || undefined,
    type: (["income", "expense", "transfer", "adjustment", "refund"] as const).find((t) => t === sp.get("jenis")),
    from: sp.get("dari") || undefined,
    to: sp.get("sampai") || undefined,
    limit: 2000,
  };

  const tz = await getUserTimezone(db, user.id);
  const { items } = await listTransactions(db, user.id, filter);

  const header = ["Tanggal", "Jam", "Jenis", "Nominal", "Wallet", "Kategori", "Deskripsi", "Catatan", "Status"];
  const rows = items.map((t) => [
    toLocalDateString(t.occurredAt, tz),
    toLocalTimeString(t.occurredAt, tz),
    TYPE_LABEL[t.type] ?? t.type,
    t.signed,
    t.walletName,
    t.categoryName ?? "",
    t.description ?? "",
    t.notes ?? "",
    t.status,
  ]);

  const csv = "\uFEFF" + toCsv([header, ...rows]);
  const stamp = toLocalDateString(new Date(), tz);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kasfolio-transaksi-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
