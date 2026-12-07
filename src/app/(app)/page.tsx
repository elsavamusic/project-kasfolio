import Link from "next/link";
import { Alert, Card, Empty, Money, WALLET_TYPE_LABEL } from "@/components/ui";
import { TxList } from "@/components/tx-list";
import { HideAmounts, HideToggle } from "@/components/hide-amounts";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { currentMonth, monthName } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { getDashboard } from "@/server/dashboard";

export const metadata = { title: "Beranda" };

function monthHref(ws: string | undefined, bulan?: string) {
  const p = new URLSearchParams();
  if (ws) p.set("ws", ws);
  if (bulan) p.set("bulan", bulan);
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ ws?: string; bulan?: string }> }) {
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const m = /^(\d{4})-(\d{2})$/.exec(sp.bulan ?? "");
  const parsedYear = m ? Number(m[1]) : undefined;
  const parsedMonth = m ? Number(m[2]) : undefined;
  const validPeriod =
    parsedYear !== undefined && parsedMonth !== undefined && parsedYear >= 2000 && parsedYear <= 2100 && parsedMonth >= 1 && parsedMonth <= 12;
  const d = await getDashboard(db, user.id, {
    workspaceId: sp.ws,
    ...(validPeriod ? { year: parsedYear, month: parsedMonth } : {}),
  });
  const sel = d.selectedWorkspace;
  const qs = sel ? `?ws=${sel.workspaceId}` : "";
  const prev = d.month === 1 ? `${d.year - 1}-12` : `${d.year}-${String(d.month - 1).padStart(2, "0")}`;
  const next = d.month === 12 ? `${d.year + 1}-01` : `${d.year}-${String(d.month + 1).padStart(2, "0")}`;
  const nowMonth = currentMonth(d.tz);
  const isCurrentMonth = d.year === nowMonth.year && d.month === nowMonth.month;
  const negative = d.wallets.filter((w) => w.negativeWarning);
  const maxCat = Math.max(1, ...d.topCategories.map((c) => c.total));

  return (
    <HideAmounts>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Hai, {user.name.split(" ")[0]} 👋</h1>
        <HideToggle />
      </div>

      <WorkspaceTabs basePath="/" workspaces={d.workspaces} selectedId={sel?.workspaceId} />

      {d.wallets.length === 0 && (
        <Card className="mb-4">
          <p className="mb-3 font-semibold">Mulai dengan menambah wallet pertama</p>
          <p className="mb-3 text-sm text-muted">Wallet adalah tempat uang kamu berada, misalnya BCA, Cash, atau GoPay.</p>
          <Link href="/wallet/baru" className="inline-block rounded-xl bg-primary px-4 py-2 font-semibold text-white">
            + Tambah wallet
          </Link>
        </Card>
      )}

      <Card className="mb-4 bg-primary text-white">
        <div className="text-sm opacity-80">Total saldo{sel ? ` · ${sel.name}` : d.workspaces.length > 1 ? " · semua buku" : ""}</div>
        <div className="mt-1 text-3xl font-bold" data-amount>
          <Money value={d.totalBalance} />
        </div>
      </Card>

      {negative.length > 0 && (
        <div className="mb-4">
          <Alert tone="warn">
            Saldo negatif: {negative.map((w) => w.name).join(", ")}. Cek apakah ada transaksi yang belum dicatat.
          </Alert>
        </div>
      )}

      <div className="mb-2 flex items-center justify-between text-sm">
        <div className="flex items-center gap-1">
          <Link href={monthHref(sel?.workspaceId, prev)} className="rounded-lg px-2 py-1 text-primary hover:bg-line" aria-label="Bulan sebelumnya">
            ←
          </Link>
          <span className="font-medium text-muted">
            {monthName(d.month)} {d.year}
          </span>
          <Link href={monthHref(sel?.workspaceId, next)} className="rounded-lg px-2 py-1 text-primary hover:bg-line" aria-label="Bulan berikutnya">
            →
          </Link>
        </div>
        {!isCurrentMonth && (
          <Link href={monthHref(sel?.workspaceId)} className="text-xs text-primary underline">
            Bulan ini
          </Link>
        )}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Card>
          <div className="text-xs text-muted">Pemasukan</div>
          <div className="mt-1 font-bold text-income" data-amount>
            <Money value={d.income} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-muted">Pengeluaran</div>
          <div className="mt-1 font-bold text-expense" data-amount>
            <Money value={d.expense} />
          </div>
        </Card>
        {sel && (d.transferIn > 0 || d.transferOut > 0) && (
          <Card className="col-span-2 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted">Transfer masuk dari buku lain</span><span data-amount><Money value={d.transferIn} /></span></div>
            <div className="flex justify-between"><span className="text-muted">Transfer keluar ke buku lain</span><span data-amount><Money value={d.transferOut} /></span></div>
            <p className="text-xs text-muted">Bukan pemasukan/pengeluaran, hanya perpindahan uang antar buku kamu.</p>
          </Card>
        )}
        <Card className="col-span-2 flex items-center justify-between">
          <span className="text-sm text-muted">Arus kas bersih</span>
          <span className={d.net >= 0 ? "font-bold text-income" : "font-bold text-expense"} data-amount>
            <Money value={d.net} sign />
          </span>
        </Card>
      </div>

      {sel?.type === "business" && (
        <Link href={`/usaha/${sel.workspaceId}`} className="mb-4 block rounded-2xl border border-primary/40 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          Lihat laba rugi {sel.name} →
        </Link>
      )}

      <h2 className="mb-2 font-semibold">Kategori pengeluaran terbesar</h2>
      {d.topCategories.length === 0 ? (
        <Empty>Belum ada pengeluaran bulan ini.</Empty>
      ) : (
        <Card className="mb-4 space-y-3">
          {d.topCategories.map((c) => (
            <div key={c.id}>
              <div className="mb-1 flex justify-between text-sm">
                <span>{c.name}</span>
                <span data-amount>
                  <Money value={c.total} />
                </span>
              </div>
              <div className="h-2 rounded-full bg-line">
                <div className="h-2 rounded-full" style={{ width: `${(c.total / maxCat) * 100}%`, background: c.color }} />
              </div>
            </div>
          ))}
        </Card>
      )}

      <div className="mb-2 mt-4 flex items-center justify-between">
        <h2 className="font-semibold">Wallet</h2>
        <Link href="/wallet" className="text-sm text-primary">Semua</Link>
      </div>
      {d.wallets.length > 0 && (
        <ul className="mb-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {d.wallets.map((w) => (
            <li key={w.id}>
              <Link href={`/wallet/${w.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-line/40">
                <span className="size-2.5 rounded-full" style={{ background: w.color }} />
                <div className="flex-1">
                  <div className="text-sm font-medium">{w.name}</div>
                  <div className="text-xs text-muted">
                    {WALLET_TYPE_LABEL[w.walletType]}
                    {!sel && d.workspaces.length > 1 && ` · ${w.workspaceName}`}
                    {!w.includeInTotal && " · tidak masuk total"}
                  </div>
                </div>
                <span className={w.balance < 0 ? "text-expense" : ""} data-amount>
                  <Money value={w.balance} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mb-2 mt-4 flex items-center justify-between">
        <h2 className="font-semibold">Transaksi terakhir</h2>
        <Link href={`/transaksi${qs}`} className="text-sm text-primary">Semua</Link>
      </div>
      {d.recent.length === 0 ? <Empty>Belum ada transaksi.</Empty> : <TxList items={d.recent} tz={d.tz} groupByDate={false} />}
    </HideAmounts>
  );
}
