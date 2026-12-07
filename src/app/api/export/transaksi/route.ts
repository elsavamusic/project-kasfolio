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

  // Dukung parameter shortcut ?bulan=YYYY-MM untuk ekspor laporan bulanan langsung dari Beranda
  const bulanParam = sp.get("bulan");
  const mBulan = /^(\d{4})-(\d{2})$/.exec(bulanParam ?? "");
  let from = sp.get("dari") || undefined;
  let to = sp.get("sampai") || undefined;
  if (mBulan && !from && !to) {
    const y = Number(mBulan[1]);
    const m = Number(mBulan[2]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12) {
      const lastDay = new Date(y, m, 0).getDate();
      from = `${mBulan[1]}-${mBulan[2]}-01`;
      to = `${mBulan[1]}-${mBulan[2]}-${String(lastDay).padStart(2, "0")}`;
    }
  }

  const filter: TxFilter = {
    workspaceId: ws,
    q: sp.get("q") || undefined,
    walletId: sp.get("wallet") || undefined,
    categoryId: sp.get("kategori") || undefined,
    type: (["income", "expense", "transfer", "adjustment", "refund"] as const).find((t) => t === sp.get("jenis")),
    from,
    to,
    limit: 2000,
  };

  const tz = await getUserTimezone(db, user.id);
  const { items, totalIn, totalOut } = await listTransactions(db, user.id, filter);

  const header = ["Tanggal", "Jam", "Jenis", "Nominal", "Wallet", "Kategori", "Deskripsi", "Catatan", "Status"];
  const rows: Array<Array<string | number>> = items.map((t) => [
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

  if (mBulan || from || to) {
    rows.push([]);
    rows.push(["RINGKASAN", mBulan ? mBulan[0] : `${from ?? ""} s/d ${to ?? ""}`, "Total Pemasukan", totalIn, "", "", "", "", ""]);
    rows.push(["RINGKASAN", "", "Total Pengeluaran", -totalOut, "", "", "", "", ""]);
    rows.push(["RINGKASAN", "", "Arus Kas Bersih", totalIn - totalOut, "", "", "", "", ""]);
  }

  const csv = "\uFEFF" + toCsv([header, ...rows]);
  const stamp = mBulan ? `laporan-${mBulan[0]}` : `transaksi-${toLocalDateString(new Date(), tz)}`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kasfolio-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
