import Link from "next/link";
import { Alert, Card, Empty, Money, PageHeader, WALLET_TYPE_LABEL, cx } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { listWallets } from "@/server/wallets";

export const metadata = { title: "Wallet" };

function WalletTypeIcon({ type }: { type: string }) {
  const props = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (type) {
    case "bank":
      return (
        <svg {...props}>
          <path d="M3 22h18" />
          <path d="M6 18v-7" />
          <path d="M10 18v-7" />
          <path d="M14 18v-7" />
          <path d="M18 18v-7" />
          <polygon points="12 2 20 7 4 7" />
        </svg>
      );
    case "ewallet":
      return (
        <svg {...props}>
          <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
          <path d="M12 18h.01" />
        </svg>
      );
    case "cash":
      return (
        <svg {...props}>
          <rect width="20" height="12" x="2" y="6" rx="2" />
          <circle cx="12" cy="12" r="2" />
          <path d="M6 12h.01M18 12h.01" />
        </svg>
      );
    case "savings":
      return (
        <svg {...props}>
          <path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z" />
          <path d="M2 9v1c0 1.1.9 2 2 2h1" />
        </svg>
      );
    case "investment":
      return (
        <svg {...props}>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    case "credit":
      return (
        <svg {...props}>
          <rect width="20" height="14" x="2" y="5" rx="2" />
          <line x1="2" x2="22" y1="10" y2="10" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </svg>
      );
  }
}

export default async function WalletsPage() {
  const { user, db } = await requireUser();
  const all = await listWallets(db, user.id, { includeArchived: true });
  const active = all.filter((w) => !w.archivedAt);
  const archived = all.filter((w) => w.archivedAt);

  // Total saldo dinamis dari seluruh wallet aktif yang dihitung dalam total
  const includedWallets = active.filter((w) => w.includeInTotal);
  const excludedCount = active.length - includedWallets.length;
  const grandTotal = includedWallets.reduce((s, w) => s + w.balance, 0);
  const positiveSum = Math.max(1, includedWallets.reduce((s, w) => s + Math.max(0, w.balance), 0));

  const groups = new Map<string, typeof active>();
  for (const w of active) groups.set(w.workspaceName, [...(groups.get(w.workspaceName) ?? []), w]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Wallet"
        action={
          <Link
            href="/wallet/baru"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] transition hover:-translate-y-0.5 active:translate-y-[1px] active:border-b-0 sm:text-sm"
          >
            + Tambah Wallet
          </Link>
        }
      />

      {/* Hero Summary Card — TOTAL SALDO SELURUH WALLET */}
      <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-white via-white to-primary-soft/55 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
              Total Saldo Seluruh Wallet
            </div>
            <div className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl" data-amount>
              <Money value={grandTotal} />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 font-bold text-text">
                <span className="size-2 rounded-full bg-income" />
                {active.length} wallet aktif
              </span>
              {groups.size > 1 && (
                <span className="rounded-full border border-line bg-card px-3 py-1 font-semibold text-muted">
                  {groups.size} buku keuangan
                </span>
              )}
              {excludedCount > 0 && (
                <span className="rounded-full border border-line bg-surface px-3 py-1 font-semibold text-muted">
                  {excludedCount} tidak masuk total
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/transaksi/baru?jenis=transfer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-line border-b-[3px] border-b-[#CBD5E1] bg-gradient-to-b from-white to-surface px-4 py-2 text-xs font-bold text-text transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-[1px] sm:text-sm"
            >
              ⇄ Transfer Antar Wallet
            </Link>
            <Link
              href="/wallet/baru"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.25)] transition hover:-translate-y-0.5 active:translate-y-[1px] sm:text-sm"
            >
              + Tambah Wallet
            </Link>
          </div>
        </div>
      </Card>

      {active.some((w) => w.negativeWarning) && (
        <Alert tone="warn">Ada wallet dengan saldo negatif. Cek transaksi yang mungkin belum dicatat atau lakukan penyesuaian saldo.</Alert>
      )}

      {active.length === 0 ? (
        <Empty>
          <p className="font-semibold text-text">Belum ada wallet aktif</p>
          <p className="mt-1 text-xs text-muted">Tambahkan rekening Bank (BCA, Mandiri, BRI), E-Wallet (DANA, GoPay), atau Dompet Cash untuk mulai melacak saldo.</p>
          <Link
            href="/wallet/baru"
            className="mt-4 inline-flex items-center justify-center rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-5 py-2.5 text-sm font-bold text-white shadow-sm"
          >
            + Buat Wallet Pertama
          </Link>
        </Empty>
      ) : (
        <div className="space-y-6">
          {[...groups.entries()].map(([wsName, list]) => {
            const wsSubtotal = list.filter((w) => w.includeInTotal).reduce((s, w) => s + w.balance, 0);
            return (
              <section key={wsName} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">{wsName}</h2>
                    <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-muted">{list.length}</span>
                  </div>
                  <div className="text-xs font-bold text-muted" data-amount>
                    Subtotal: <Money value={wsSubtotal} className="font-extrabold text-[#0F172A]" />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {list.map((w) => {
                    const sharePct = w.includeInTotal && w.balance > 0 ? Math.min(100, Math.round((w.balance / positiveSum) * 100)) : 0;
                    return (
                      <div
                        key={w.id}
                        className="group flex flex-col justify-between gap-3.5 rounded-2xl border border-line bg-card p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-primary/35 hover:shadow-[0_8px_22px_rgba(15,23,42,0.07)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                              style={{ background: w.color }}
                            >
                              <WalletTypeIcon type={w.walletType} />
                            </span>
                            <div className="min-w-0">
                              <Link href={`/wallet/${w.id}`} className="block truncate text-base font-extrabold text-[#0F172A] group-hover:text-primary">
                                {w.name}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                                <span className="font-semibold">{WALLET_TYPE_LABEL[w.walletType] ?? w.walletType}</span>
                                {!w.includeInTotal && (
                                  <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-muted">
                                    Di luar total
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right" data-amount>
                            <div className={cx("text-lg font-extrabold tracking-tight", w.balance < 0 ? "text-expense" : "text-[#0F172A]")}>
                              <Money value={w.balance} />
                            </div>
                            {w.includeInTotal && sharePct > 0 && (
                              <div className="text-[11px] font-semibold text-muted">{sharePct}% dari total</div>
                            )}
                          </div>
                        </div>

                        {w.notes && (
                          <p className="truncate rounded-xl bg-surface px-3 py-1.5 text-xs font-medium text-muted">
                            {w.notes}
                          </p>
                        )}

                        {w.includeInTotal && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${Math.max(sharePct, w.balance > 0 ? 4 : 0)}%`, background: w.color }}
                            />
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                          <Link
                            href={`/transaksi/baru?wallet=${w.id}`}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary-soft px-3 py-2 text-xs font-bold text-primary transition hover:bg-primary hover:text-white"
                          >
                            + Catat
                          </Link>
                          <Link
                            href={`/transaksi?wallet=${w.id}`}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-text transition hover:border-primary/40 hover:text-primary"
                          >
                            Mutasi
                          </Link>
                          <Link
                            href={`/wallet/${w.id}`}
                            className="inline-flex items-center justify-center rounded-xl border border-line bg-card px-3 py-2 text-xs font-bold text-muted transition hover:border-primary/40 hover:text-text"
                          >
                            Edit / Kelola
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {archived.length > 0 && (
        <details className="rounded-2xl border border-line bg-card p-4">
          <summary className="cursor-pointer text-sm font-bold text-muted">
            Wallet Diarsipkan ({archived.length})
          </summary>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface/60">
            {archived.map((w) => (
              <li key={w.id}>
                <Link href={`/wallet/${w.id}`} className="flex items-center justify-between px-3.5 py-3 text-sm transition hover:bg-surface">
                  <div>
                    <div className="font-bold text-text">{w.name}</div>
                    <div className="text-xs text-muted">{WALLET_TYPE_LABEL[w.walletType]} · Diarsipkan</div>
                  </div>
                  <Money value={w.balance} className="font-bold text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
