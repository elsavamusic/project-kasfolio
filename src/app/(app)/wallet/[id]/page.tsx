import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteWalletAction } from "@/app/actions";
import { ArchiveWalletDialog } from "@/components/archive-wallet-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { AnimatedCurrency, FinancialAmount } from "@/components/financial-amount";
import { ChevronDownIcon, EditIcon, PlusIcon, SparklesIcon, TrashIcon, WalletIcon } from "@/components/icons";
import { TxList } from "@/components/tx-list";
import { Alert, Card, Empty, PageHeader, WALLET_TYPE_LABEL, cx } from "@/components/ui";
import { WalletDetailQuickActions } from "@/components/wallet-detail-actions";
import { AdjustForm, WalletForm } from "@/components/wallet-forms";
import { formatDateId } from "@/lib/dates";
import { getWalletFor } from "@/server/access";
import { requireUser } from "@/server/auth";
import { AppError } from "@/server/errors";
import { listTransactions } from "@/server/transactions";
import { getUserTimezone, getWalletBalance, getWalletDeleteEligibility, listWallets } from "@/server/wallets";

export const metadata = { title: "Detail wallet" };

export default async function WalletDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, db } = await requireUser();
  let wallet;
  try {
    wallet = await getWalletFor(db, user.id, id);
  } catch (err) {
    if (err instanceof AppError) notFound();
    throw err;
  }
  const tz = await getUserTimezone(db, user.id);
  const balance = await getWalletBalance(db, user.id, id);
  const allWallets = await listWallets(db, user.id, { includeArchived: true });
  const activeWallets = allWallets.filter((w) => !w.archivedAt);
  const activeWalletCount = activeWallets.length;
  const otherActiveWalletCount = activeWallets.filter((w) => w.id !== id).length;
  const info = allWallets.find((w) => w.id === id)!;
  const history = await listTransactions(db, user.id, { walletId: id, limit: 100 });
  const deleteCheck = await getWalletDeleteEligibility(db, id, wallet.openingBalance);
  const activity = deleteCheck.activityCount;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        title={wallet.name}
        subtitle={`${WALLET_TYPE_LABEL[wallet.walletType] ?? "Wallet"} · Buku ${info.workspaceName}`}
        back="/wallet"
      />

      {wallet.archivedAt && (
        <Alert tone="warn">
          Wallet ini sedang diarsipkan — tidak muncul di form transaksi baru, tetapi seluruh riwayatnya tetap aman tersimpan.
        </Alert>
      )}

      {/* KARTU 1 — Ringkasan Saldo & Aksi Cepat */}
      <Card className="border-primary/15 bg-gradient-to-br from-white via-white to-primary-soft/45 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
              style={{ background: wallet.color || "#0A68F4" }}
            >
              <WalletIcon size={22} />
            </span>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                Saldo Saat Ini
              </div>
              <div
                className="mt-0.5 text-3xl font-extrabold tracking-tight sm:text-4xl"
                data-amount
              >
                <AnimatedCurrency value={balance} type="balance" />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold",
                wallet.archivedAt
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-income/25 bg-[#ECFDF5] text-income",
              )}
            >
              <span className={cx("size-1.5 rounded-full", wallet.archivedAt ? "bg-amber-500" : "bg-income")} />
              {wallet.archivedAt ? "Diarsipkan" : "Aktif"}
            </span>
            <span className="rounded-full border border-line bg-white px-3 py-1 text-[11px] font-semibold text-muted">
              {wallet.includeInTotal ? "Masuk Total Saldo" : "Terpisah dari Total"}
            </span>
          </div>
        </div>

        {/* Info Ringkas Saldo Awal & Aktivitas */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white/90 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-muted">Saldo Awal Tercatat</div>
            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <span className="text-sm font-extrabold" data-amount>
                <FinancialAmount value={wallet.openingBalance} type="balance" />
              </span>
              <span className="text-[11px] font-medium text-muted">
                per {formatDateId(new Date(`${wallet.openingDate}T00:00:00Z`), "UTC")}
              </span>
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white/90 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-muted">Aktivitas Wallet</div>
            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <span className="text-sm font-extrabold text-[#0F172A]">{activity} transaksi</span>
              <span className="text-[11px] font-medium text-muted">{WALLET_TYPE_LABEL[wallet.walletType]}</span>
            </div>
          </div>
        </div>

        {wallet.notes && (
          <div className="mt-3 rounded-xl border border-line/80 bg-surface px-3.5 py-2 text-xs text-muted">
            <b className="text-text">Catatan:</b> {wallet.notes}
          </div>
        )}

        {info.negativeWarning && (
          <div className="mt-3">
            <Alert tone="warn">Saldo negatif. Mungkin ada pemasukan yang belum dicatat atau perlu penyesuaian saldo.</Alert>
          </div>
        )}
        {info.openingAfterFirstTx && (
          <div className="mt-3">
            <Alert tone="warn">Tanggal saldo awal lebih baru dari transaksi pertama di wallet ini. Cek lagi tanggal saldo awalnya di pengaturan di bawah.</Alert>
          </div>
        )}

        {!wallet.archivedAt && (
          <WalletDetailQuickActions
            walletId={id}
            walletName={wallet.name}
            activeWalletCount={activeWalletCount}
          />
        )}
      </Card>

      {/* KARTU 2 — Riwayat Transaksi Wallet */}
      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-[#0F172A]">Riwayat Transaksi</h2>
              <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-bold text-muted">
                {history.items.length} catatan
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Semua uang masuk, keluar, dan transfer yang memengaruhi saldo {wallet.name}.
            </p>
          </div>
          {history.items.length > 0 && (
            <Link
              href={`/transaksi?wallet=${id}`}
              className="text-xs font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center"
            >
              Filter lengkap →
            </Link>
          )}
        </div>

        {history.items.length === 0 ? (
          <Empty>
            <p>Belum ada transaksi di wallet ini. Mulai catat pemasukan, pengeluaran, atau impor mutasi.</p>
            {!wallet.archivedAt && (
              <div className="mt-3">
                <Link
                  href={`/transaksi/baru?jenis=expense&wallet=${id}`}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] max-md:min-h-[44px]"
                >
                  <PlusIcon size={15} />
                  <span>Catat Transaksi Pertama</span>
                </Link>
              </div>
            )}
          </Empty>
        ) : (
          <TxList items={history.items} tz={tz} />
        )}
      </Card>

      {/* KARTU 3 — Pengaturan & Kelola Wallet */}
      <Card className="overflow-hidden p-0">
        <div className="border-b border-line bg-surface/65 px-5 py-3.5 sm:px-6">
          <div className="text-xs font-extrabold uppercase tracking-wider text-primary">Pengaturan Wallet</div>
          <div className="mt-0.5 text-xs text-muted">
            Sesuaikan saldo jika berbeda dengan rekening asli, ubah info wallet, atau arsipkan.
          </div>
        </div>

        <div className="divide-y divide-line">
          {!wallet.archivedAt && (
            <details className="group px-5 py-4 sm:px-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 max-md:min-h-[44px]">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <SparklesIcon size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#0F172A]">Sesuaikan Saldo (Koreksi Cepat)</div>
                    <div className="text-xs text-muted">
                      Samakan saldo aplikasi dengan saldo asli tanpa merusak laporan pemasukan/pengeluaran.
                    </div>
                  </div>
                </div>
                <ChevronDownIcon size={18} className="shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <div className="mt-4 rounded-2xl border border-line bg-surface/60 p-4">
                <p className="mb-3 text-xs leading-relaxed text-muted">
                  Masukkan saldo asli yang ada di rekening/dompetmu saat ini. Kasfolio akan otomatis menghitung selisihnya sebagai penyesuaian saldo.
                </p>
                <AdjustForm walletId={id} />
              </div>
            </details>
          )}

          <details className="group px-5 py-4 sm:px-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 max-md:min-h-[44px]">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-text ring-1 ring-line">
                  <EditIcon size={17} />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0F172A]">Ubah Info &amp; Saldo Awal Wallet</div>
                  <div className="text-xs text-muted">
                    Ganti nama wallet, jenis penyimpanan, warna ikon, tanggal saldo awal, atau catatan.
                  </div>
                </div>
              </div>
              <ChevronDownIcon size={18} className="shrink-0 text-muted transition group-open:rotate-180" />
            </summary>
            <div className="mt-4">
              <WalletForm defaultDate={wallet.openingDate} workspaces={[]} initial={{ ...wallet, notes: wallet.notes }} />
            </div>
          </details>

          <div className="px-5 py-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-expense">
                  <TrashIcon size={17} />
                </span>
                <div>
                  <div className="text-sm font-extrabold text-[#0F172A]">Arsip &amp; Hapus Wallet</div>
                  <p className="text-xs text-muted">
                    {deleteCheck.canDelete
                      ? "Wallet belum punya transaksi dan saldonya Rp0 — kamu bisa mengarsipkan atau menghapus permanen."
                      : deleteCheck.reason === "has_transactions" || deleteCheck.reason === "has_relations"
                        ? "Wallet yang sudah punya transaksi atau relasi transfer/impor tidak bisa dihapus permanen. Gunakan Arsip agar riwayat & laporan historis tetap aman."
                        : "Wallet masih memiliki saldo (bukan Rp0). Pindahkan/kosongkan saldo menjadi Rp0 terlebih dahulu untuk menghapus permanen, atau gunakan Arsip."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ArchiveWalletDialog
                  walletId={id}
                  walletName={wallet.name}
                  balance={balance}
                  isArchived={Boolean(wallet.archivedAt)}
                  otherActiveWalletCount={otherActiveWalletCount}
                />
                {deleteCheck.canDelete && (
                  <ConfirmButton
                    action={deleteWalletAction.bind(null, id)}
                    label="Hapus Permanen"
                    variant="danger"
                    question="Wallet ini belum punya transaksi dan saldonya Rp0, sehingga akan dihapus permanen. Lanjutkan?"
                    confirmLabel="Ya, hapus"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
