import Link from "next/link";
import { Alert, Empty, Money, PageHeader, WALLET_TYPE_LABEL } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { listWallets } from "@/server/wallets";

export const metadata = { title: "Wallet" };

export default async function WalletsPage() {
  const { user, db } = await requireUser();
  const all = await listWallets(db, user.id, { includeArchived: true });
  const active = all.filter((w) => !w.archivedAt);
  const archived = all.filter((w) => w.archivedAt);
  const groups = new Map<string, typeof active>();
  for (const w of active) groups.set(w.workspaceName, [...(groups.get(w.workspaceName) ?? []), w]);

  return (
    <div>
      <PageHeader
        title="Wallet"
        action={
          <Link
            href="/wallet/baru"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-3.5 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] transition hover:-translate-y-0.5 active:translate-y-[1px] active:border-b-0 sm:px-4 sm:text-sm"
          >
            + Tambah Wallet
          </Link>
        }
      />
      {active.length === 0 && <Empty>Belum ada wallet. Tambahkan BCA, Cash, GoPay, atau tempat uangmu yang lain.</Empty>}
      {[...groups.entries()].map(([ws, list]) => (
        <section key={ws} className="mb-5">
          <div className="mb-1 flex justify-between px-1 text-sm text-muted">
            <span>{ws}</span>
            <Money value={list.filter((w) => w.includeInTotal).reduce((s, w) => s + w.balance, 0)} />
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {list.map((w) => (
              <li key={w.id}>
                <Link href={`/wallet/${w.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-line/40">
                  <span className="size-3 rounded-full" style={{ background: w.color }} />
                  <div className="flex-1">
                    <div className="font-medium">{w.name}</div>
                    <div className="text-xs text-muted">{WALLET_TYPE_LABEL[w.walletType]}{!w.includeInTotal && " · tidak masuk total"}</div>
                  </div>
                  <Money value={w.balance} className={w.balance < 0 ? "text-expense" : ""} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {active.some((w) => w.negativeWarning) && <Alert tone="warn">Ada wallet dengan saldo negatif. Cek transaksi yang mungkin belum dicatat.</Alert>}
      {archived.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm text-muted">Diarsipkan ({archived.length})</summary>
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card opacity-70">
            {archived.map((w) => (
              <li key={w.id}>
                <Link href={`/wallet/${w.id}`} className="flex justify-between px-3 py-3"><span>{w.name}</span><Money value={w.balance} /></Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
