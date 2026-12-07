import Link from "next/link";
import { Alert, Card, Empty, Money, PageHeader, inputClass } from "@/components/ui";
import { TxList } from "@/components/tx-list";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { listMemberships } from "@/server/access";
import { requireUser } from "@/server/auth";
import { listCategories } from "@/server/categories";
import { AppError } from "@/server/errors";
import { listTransactions, type TxFilter } from "@/server/transactions";
import { getUserTimezone, listWallets } from "@/server/wallets";

export const metadata = { title: "Transaksi" };

type SP = { ws?: string; q?: string; wallet?: string; kategori?: string; jenis?: string; dari?: string; sampai?: string; pesan?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const tz = await getUserTimezone(db, user.id);
  const memberships = await listMemberships(db, user.id);
  const ws = memberships.find((m) => m.workspaceId === sp.ws)?.workspaceId;
  const wallets = await listWallets(db, user.id, { includeArchived: true, workspaceId: ws });
  const cats = await listCategories(db, user.id, { includeArchived: true, workspaceId: ws });
  const filter: TxFilter = {
    workspaceId: ws,
    q: sp.q || undefined,
    walletId: sp.wallet || undefined,
    categoryId: sp.kategori || undefined,
    type: (["income", "expense", "transfer", "adjustment", "refund"] as const).find((t) => t === sp.jenis),
    from: sp.dari || undefined,
    to: sp.sampai || undefined,
  };
  let result: Awaited<ReturnType<typeof listTransactions>> | null = null;
  let error: string | null = null;
  try {
    result = await listTransactions(db, user.id, filter);
  } catch (err) {
    if (err instanceof AppError) error = err.message;
    else throw err;
  }
  const active = Object.entries(filter).some(([k, v]) => k !== "workspaceId" && Boolean(v));
  const exportParams = new URLSearchParams();
  if (ws) exportParams.set("ws", ws);
  if (sp.q) exportParams.set("q", sp.q);
  if (sp.wallet) exportParams.set("wallet", sp.wallet);
  if (sp.kategori) exportParams.set("kategori", sp.kategori);
  if (sp.jenis) exportParams.set("jenis", sp.jenis);
  if (sp.dari) exportParams.set("dari", sp.dari);
  if (sp.sampai) exportParams.set("sampai", sp.sampai);
  const exportHref = `/api/export/transaksi${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  return (
    <div>
      <PageHeader
        title="Transaksi"
        action={
          <div className="flex items-center gap-2">
            <a href={exportHref} className="rounded-xl border border-line bg-card px-3 py-2 text-sm font-medium hover:bg-line/50">
              Ekspor CSV
            </a>
            <Link href="/transaksi/baru" className="rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-white">+ Tambah</Link>
          </div>
        }
      />
      {sp.pesan === "tersimpan" && <div className="mb-3"><Alert tone="success">Tersimpan.</Alert></div>}
      {sp.pesan === "dihapus" && <div className="mb-3"><Alert tone="success">Dipindah ke Sampah. <Link href="/sampah" className="underline">Buka Sampah</Link></Alert></div>}

      <WorkspaceTabs basePath="/transaksi" workspaces={memberships} selectedId={ws} />

      <form className="mb-4 space-y-2" method="get">
        {ws && <input type="hidden" name="ws" value={ws} />}
        <input name="q" defaultValue={sp.q} placeholder="Cari deskripsi atau catatan..." className={inputClass} />
        <details open={active && !sp.q}>
          <summary className="cursor-pointer text-sm text-primary">Filter</summary>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <select name="wallet" defaultValue={sp.wallet ?? ""} className={inputClass}>
              <option value="">Semua wallet</option>
              {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}{w.archivedAt ? " (diarsip)" : ""}</option>)}
            </select>
            <select name="jenis" defaultValue={sp.jenis ?? ""} className={inputClass}>
              <option value="">Semua jenis</option>
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
              <option value="transfer">Transfer</option>
              <option value="adjustment">Penyesuaian</option>
              <option value="refund">Refund</option>
            </select>
            <select name="kategori" defaultValue={sp.kategori ?? ""} className={inputClass + " col-span-2"}>
              <option value="">Semua kategori</option>
              {cats.map((c) => (
                <optgroup key={c.id} label={`${c.name} (${c.kind === "income" ? "masuk" : "keluar"})`}>
                  <option value={c.id}>{c.name} (semua)</option>
                  {c.children.map((k) => <option key={k.id} value={k.id}>— {k.name}</option>)}
                </optgroup>
              ))}
            </select>
            <label className="text-xs text-muted">Dari<input type="date" name="dari" defaultValue={sp.dari} className={inputClass} /></label>
            <label className="text-xs text-muted">Sampai<input type="date" name="sampai" defaultValue={sp.sampai} className={inputClass} /></label>
          </div>
        </details>
        <div className="flex gap-2">
          <button className="rounded-xl bg-gradient-to-b from-[#1778FF] to-primary px-4 py-2.5 text-sm font-bold text-white shadow-[0_4px_12px_rgba(10,104,244,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(10,104,244,0.34)] active:scale-95">Terapkan</button>
          {active && <Link href={ws ? `/transaksi?ws=${ws}` : "/transaksi"} className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition hover:bg-line/50">Reset</Link>}
        </div>
      </form>

      {error && <Alert>{error}</Alert>}
      {result && (
        <>
          <Card className="mb-4 grid grid-cols-3 gap-2 text-center text-sm">
            <div><div className="text-xs text-muted">Masuk</div><Money value={result.totalIn} className="font-semibold text-income" /></div>
            <div><div className="text-xs text-muted">Keluar</div><Money value={result.totalOut} className="font-semibold text-expense" /></div>
            <div><div className="text-xs text-muted">Jumlah</div><span className="font-semibold">{result.count}</span></div>
          </Card>
          {result.items.length === 0 ? (
            <Empty>{active ? "Tidak ada transaksi yang cocok dengan filter." : "Belum ada transaksi. Tekan + untuk mencatat."}</Empty>
          ) : (
            <TxList items={result.items} tz={tz} />
          )}
          {result.count > result.items.length && (
            <p className="mt-3 text-center text-xs text-muted">Menampilkan {result.items.length} dari {result.count} transaksi terbaru. Persempit filter untuk melihat sisanya.</p>
          )}
        </>
      )}
    </div>
  );
}
