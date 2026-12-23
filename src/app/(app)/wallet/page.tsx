import Link from "next/link";
import { ArchiveWalletDialog } from "@/components/archive-wallet-dialog";
import { AnimatedCurrency, FinancialAmount } from "@/components/financial-amount";
import { MiniTutorial } from "@/components/mini-tutorial";
import { Alert, Card, Empty, PageHeader, WALLET_TYPE_LABEL } from "@/components/ui";
import { WalletGuideButton, WalletHeroActions } from "@/components/wallet-guide-actions";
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
  const archivedTotal = archived.filter((w) => w.includeInTotal).reduce((s, w) => s + w.balance, 0);
  const positiveSum = Math.max(1, includedWallets.reduce((s, w) => s + Math.max(0, w.balance), 0));

  const groups = new Map<string, typeof active>();
  for (const w of active) groups.set(w.workspaceName, [...(groups.get(w.workspaceName) ?? []), w]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Wallet"
        subtitle="Pantau saldo setiap rekening bank, e-wallet, dan uang tunai di satu tempat."
        action={<WalletGuideButton />}
      />

      {/* Hero Summary Card — TOTAL SALDO SELURUH WALLET */}
      <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-white via-white to-primary-soft/55 p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
              Total Saldo Wallet Aktif
            </div>
            <div className="mt-1.5 text-3xl font-extrabold tracking-tight sm:text-4xl" data-amount>
              <AnimatedCurrency value={grandTotal} type="balance" />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 font-bold text-text">
                <span className={active.length > 0 ? "size-2 rounded-full bg-income" : "size-2 rounded-full bg-neutral"} />
                {active.length} wallet aktif
              </span>
              {archived.length > 0 && (
                <a
                  href="#arsip"
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FFFBEB] px-3 py-1 font-semibold text-amber-900 transition hover:border-amber-400 max-md:min-h-[44px]"
                  data-amount
                >
                  <span>{archived.length} diarsipkan · Saldo historis</span>
                  <FinancialAmount value={archivedTotal} type="balance" className="font-extrabold" />
                </a>
              )}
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

          <WalletHeroActions walletCount={active.length} firstWalletName={active[0]?.name} />
        </div>
      </Card>

      {active.some((w) => w.negativeWarning) && (
        <Alert tone="warn">Ada wallet dengan saldo negatif. Cek transaksi yang mungkin belum dicatat atau lakukan penyesuaian saldo.</Alert>
      )}

      <MiniTutorial kind="wallet" />

      {active.length === 0 ? (
        <Empty>
          <p className="text-base font-extrabold text-[#0F172A]">Belum Ada Wallet Aktif</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted">
            Tambahkan Wallet untuk mulai mencatat dan mengelola pemasukan, pengeluaran, serta saldo keuanganmu.
          </p>
          {archived.length > 0 && (
            <p className="mx-auto mt-2.5 max-w-md rounded-xl border border-amber-200/80 bg-[#FFFBEB] px-3 py-2 text-xs text-amber-950">
              Kamu memiliki <b>{archived.length} wallet yang diarsipkan</b>. Riwayat transaksi sebelumnya tetap tersimpan aman di bawah dan bisa diaktifkan kembali kapan saja.
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/wallet/baru"
              className="inline-flex min-h-[42px] items-center justify-center rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-5 py-2 text-sm font-bold text-white shadow-sm max-md:min-h-[44px]"
            >
              + Tambah Wallet
            </Link>
            {archived.length > 0 && (
              <a
                href="#arsip"
                className="inline-flex min-h-[42px] items-center justify-center rounded-2xl border border-line bg-card px-4 py-2 text-xs font-bold text-text transition hover:border-primary/40 hover:text-primary max-md:min-h-[44px]"
              >
                Lihat Wallet Diarsipkan ({archived.length})
              </a>
            )}
          </div>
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
                    Subtotal: <AnimatedCurrency value={wsSubtotal} type="balance" className="font-extrabold" />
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
                              <Link href={`/wallet/${w.id}`} className="block truncate text-base font-extrabold text-[#0F172A] group-hover:text-primary max-md:min-h-[44px]">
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
                            <div className="text-lg font-extrabold tracking-tight">
                              <AnimatedCurrency value={w.balance} type="balance" />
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
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary-soft px-3 py-2 text-xs font-bold text-primary transition hover:bg-primary hover:text-white max-md:min-h-[44px]"
                          >
                            + Catat
                          </Link>
                          <Link
                            href={`/transaksi?wallet=${w.id}`}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-text transition hover:border-primary/40 hover:text-primary max-md:min-h-[44px]"
                          >
                            Mutasi
                          </Link>
                          <Link
                            href={`/wallet/${w.id}`}
                            className="inline-flex items-center justify-center rounded-xl border border-line bg-card px-3 py-2 text-xs font-bold text-muted transition hover:border-primary/40 hover:text-text max-md:min-h-[44px]"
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
        <details id="arsip" open={active.length === 0} className="rounded-2xl border border-line bg-card p-4 sm:p-5">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm font-extrabold text-[#0F172A] max-md:min-h-[44px]">
            <span>Wallet Diarsipkan ({archived.length})</span>
            <span className="text-xs font-semibold text-muted" data-amount>
              Saldo historis: <FinancialAmount value={archivedTotal} type="balance" className="font-extrabold" />
            </span>
          </summary>
          <p className="mt-1.5 text-xs text-muted">
            Wallet diarsipkan tidak muncul di form transaksi baru, tetapi seluruh riwayat transaksi &amp; laporan bulan sebelumnya tetap tersimpan.
          </p>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface/60">
            {archived.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <Link href={`/wallet/${w.id}`} className="min-w-0 flex-1 hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
                  <div className="truncate font-bold text-text">{w.name}</div>
                  <div className="text-xs text-muted">
                    {WALLET_TYPE_LABEL[w.walletType]} · {w.workspaceName} · Diarsipkan
                  </div>
                </Link>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right" data-amount>
                    <FinancialAmount value={w.balance} type="balance" className="font-extrabold" />
                  </div>
                  <ArchiveWalletDialog
                    walletId={w.id}
                    walletName={w.name}
                    balance={w.balance}
                    isArchived
                    otherActiveWalletCount={active.length}
                    compact
                  />
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
