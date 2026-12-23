"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { saveTransactionAction } from "@/app/actions";
import { formatNominalInput, formatRupiah } from "@/lib/money";
import { getFinancialColor } from "@/lib/financial-colors";
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CameraIcon,
  CheckIcon,
  PlusIcon,
  SpinnerIcon,
} from "./icons";
import { MiniTutorial } from "./mini-tutorial";
import { ModernDatePicker } from "./modern-date-picker";
import { ModernSelect } from "./modern-select";
import { Alert, Field, cx, inputClass } from "./ui";
import { useSafeForm } from "./use-safe-form";

export type WalletOption = {
  id: string;
  name: string;
  balance?: number;
  workspaceId: string;
  workspaceName: string;
  workspaceType?: "personal" | "business";
};

/** Jenis transfer yang masuk akal untuk pasangan wallet ini (Blueprint F.5). */
const KIND_OPTIONS = {
  intoBusiness: [
    ["regular", "Transfer biasa"],
    ["capital_injection", "Setoran modal (bukan omzet)"],
    ["owner_loan", "Pinjaman pemilik (jadi hutang usaha)"],
  ],
  toPersonal: [
    ["regular", "Transfer biasa"],
    ["owner_draw", "Prive / ambil untuk pribadi (bukan biaya)"],
    ["loan_repayment", "Pengembalian pinjaman pemilik"],
  ],
} as const;

export type CategoryOption = {
  id: string;
  name: string;
  kind: "income" | "expense";
  workspaceId: string;
  parentName?: string;
};

type Mode = "expense" | "income" | "transfer";

export type TxFormInitial = {
  id?: string;
  transferId?: string;
  version?: number;
  mode: Mode;
  walletId?: string;
  toWalletId?: string;
  categoryId?: string;
  amount?: string;
  fee?: string;
  kind?: string;
  date: string;
  time: string;
  description?: string;
  notes?: string;
};

function parseDigits(v: string): number {
  const n = Number(v.replace(/[^\d]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function TxForm({
  wallets,
  categories,
  initial,
  idempotencyKey,
  lockMode,
  showWorkspace,
}: {
  wallets: WalletOption[];
  categories: CategoryOption[];
  initial: TxFormInitial;
  idempotencyKey?: string;
  lockMode?: boolean;
  showWorkspace?: boolean;
}) {
  const { state, pending, formProps, err, clear } = useSafeForm(saveTransactionAction, {
    popupTitle: "Transaksi Belum Bisa Disimpan",
  });

  const isEdit = Boolean(initial.id || initial.transferId);
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [amountVal, setAmountVal] = useState<string>(initial.amount ? formatNominalInput(initial.amount) : "");
  const [feeVal, setFeeVal] = useState<string>(initial.fee ? formatNominalInput(initial.fee) : "");
  const [dateVal, setDateVal] = useState<string>(initial.date);
  // Wallet dari URL bisa saja sudah diarsipkan: pakai wallet aktif pertama.
  const startWalletId = wallets.find((w) => w.id === initial.walletId)?.id ?? wallets[0]?.id ?? "";
  const [notesVal, setNotesVal] = useState(initial.notes ?? "");
  const [walletId, setWalletId] = useState(startWalletId);
  const [categoryId, setCategoryId] = useState(initial.categoryId ?? "");
  const [fromId, setFromId] = useState(startWalletId);
  const [toId, setToId] = useState(
    initial.toWalletId ??
      wallets.find((w) => w.id !== startWalletId)?.id ??
      wallets[1]?.id ??
      "",
  );
  const [kind, setKind] = useState(initial.kind ?? "regular");

  const fromW = wallets.find((w) => w.id === fromId);
  const toW = wallets.find((w) => w.id === toId);
  const kindOptions =
    fromW?.workspaceType === "personal" && toW?.workspaceType === "business"
      ? KIND_OPTIONS.intoBusiness
      : fromW?.workspaceType === "business" && toW?.workspaceType === "personal"
        ? KIND_OPTIONS.toPersonal
        : null;
  const effectiveKind = kindOptions?.some(([v]) => v === kind) ? kind : "regular";

  const wallet = wallets.find((w) => w.id === walletId);
  // Kategori hanya dari workspace wallet terpilih dan jenis yang sesuai (AC-43).
  const cats = useMemo(
    () => categories.filter((c) => mode !== "transfer" && c.kind === mode && c.workspaceId === wallet?.workspaceId),
    [categories, mode, wallet?.workspaceId],
  );
  const selectedCat = cats.some((c) => c.id === categoryId) ? categoryId : "";
  const label = (w: WalletOption) => (showWorkspace ? `${w.name} (${w.workspaceName})` : w.name);

  const numericAmount = parseDigits(amountVal);
  const numericFee = parseDigits(feeVal);
  const needsSecondWallet = mode === "transfer" && !isEdit && wallets.length < 2;

  const addQuickAmount = (delta: number) => {
    setAmountVal(formatNominalInput(numericAmount + delta));
    clear("amount");
  };

  const modeMeta =
    mode === "expense"
      ? {
          ring: "focus-within:border-expense focus-within:ring-expense/15",
          text: "text-expense",
          pillBg: "border-expense/20 bg-[#FFF1F2]/65 text-[#9F1239]",
          goalTitle: "Tujuan: Catat Uang Keluar",
          goalDesc: "Saldo wallet terpilih akan berkurang dan tercatat di ringkasan pengeluaran bulananmu.",
          placeholder: "Contoh: Makan siang, Belanja dapur, Token listrik",
          submit:
            "border-b-[3px] border-[#B9123B] bg-gradient-to-b from-[#F43F5E] to-expense text-white shadow-[0_5px_16px_rgba(225,29,72,0.28)] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(225,29,72,0.38)] active:translate-y-[2px] active:border-b-0",
          label: "Simpan Pengeluaran",
        }
      : mode === "income"
        ? {
            ring: "focus-within:border-income focus-within:ring-income/15",
            text: "text-income",
            pillBg: "border-income/20 bg-[#ECFDF5]/65 text-[#065F46]",
            goalTitle: "Tujuan: Catat Uang Masuk",
            goalDesc: "Saldo wallet terpilih akan bertambah dan otomatis dihitung ke target pemasukan bulan ini.",
            placeholder: "Contoh: Gaji bulanan, Penjualan hari ini, Bonus",
            submit:
              "border-b-[3px] border-[#047857] bg-gradient-to-b from-[#10B981] to-income text-white shadow-[0_5px_16px_rgba(5,150,105,0.28)] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(5,150,105,0.38)] active:translate-y-[2px] active:border-b-0",
            label: "Simpan Pemasukan",
          }
        : {
            ring: "focus-within:border-primary focus-within:ring-primary/15",
            text: "text-primary",
            pillBg: "border-primary/20 bg-primary-soft/65 text-[#1E3A8A]",
            goalTitle: "Tujuan: Pindah Saldo Antar Wallet",
            goalDesc: "Uang berpindah dari wallet asal ke wallet tujuan. Total seluruh saldomu tetap sama dan tidak dianggap pengeluaran.",
            placeholder: "Contoh: Top up DANA, Sisihkan ke Dana Darurat",
            submit:
              "border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary text-white shadow-[0_5px_16px_rgba(10,104,244,0.28)] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(10,104,244,0.38)] active:translate-y-[2px] active:border-b-0",
            label: "Simpan Transfer",
          };

  if (wallets.length === 0) {
    return (
      <Alert tone="info">
        Belum ada wallet aktif.{" "}
        <Link href="/wallet/baru" className="font-bold text-primary underline">
          Tambahkan wallet pertamamu dulu
        </Link>{" "}
        sebelum mencatat transaksi.
      </Alert>
    );
  }

  return (
    <form {...formProps} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      {initial.transferId && <input type="hidden" name="transferId" value={initial.transferId} />}
      {initial.version !== undefined && <input type="hidden" name="version" value={initial.version} />}
      {idempotencyKey && <input type="hidden" name="idempotencyKey" value={idempotencyKey} />}

      {/* Tab Jenis Transaksi + Info Tujuan */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-surface p-1.5">
          {(["expense", "income", "transfer"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              disabled={lockMode && m !== mode}
              onClick={() => {
                setMode(m);
                clear();
              }}
              className={cx(
                "flex items-center justify-center gap-1.5 min-h-[46px] rounded-xl py-2.5 text-sm font-bold transition active:scale-[0.98] disabled:opacity-40",
                mode === m
                  ? m === "expense"
                    ? "bg-expense text-white shadow-xs"
                    : m === "income"
                      ? "bg-income text-white shadow-xs"
                      : "bg-primary text-white shadow-xs"
                  : "text-muted hover:text-text",
              )}
            >
              {m === "expense" ? (
                <ArrowUpRightIcon size={15} />
              ) : m === "income" ? (
                <ArrowDownLeftIcon size={15} />
              ) : (
                <ArrowLeftRightIcon size={15} />
              )}
              <span>{m === "expense" ? "Keluar" : m === "income" ? "Masuk" : "Transfer"}</span>
            </button>
          ))}
        </div>

        {/* Penjelasan singkat tujuan mode aktif */}
        <div className={cx("rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed", modeMeta.pillBg)}>
          <span className="font-extrabold">{modeMeta.goalTitle}:</span>{" "}
          <span className="opacity-90">{modeMeta.goalDesc}</span>
        </div>
      </div>

      {/* Shortcut Scan Struk Otomatis — HANYA tampil saat Keluar/Masuk baru, dengan konteks yang jelas */}
      {!isEdit && mode !== "transfer" && (
        <Link
          href="/struk"
          className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-card p-3.5 shadow-xs transition hover:border-income/45 hover:bg-[#ECFDF5]/45"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-income">
              <CameraIcon size={18} />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0F172A]">
                Malas ketik manual? Coba Scan Struk Otomatis
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                Upload foto struk belanja atau screenshot bukti bayar — nominal &amp; tanggal terisi otomatis.
              </div>
            </div>
          </div>
          <ArrowRightIcon size={16} className="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-income" />
        </Link>
      )}

      {state.error && !state.field && <Alert>{state.error}</Alert>}

      {/* Guard ramah jika mode Transfer tapi user baru punya 1 wallet */}
      {needsSecondWallet ? (
        <div className="rounded-3xl border border-primary/25 bg-gradient-to-br from-white via-white to-primary-soft/55 p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <ArrowLeftRightIcon size={20} />
            </span>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                Langkah Awal Sebelum Transfer
              </div>
              <h2 className="mt-0.5 text-base font-extrabold text-[#0F172A]">
                Kamu butuh minimal 2 wallet untuk transfer
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Saat ini kamu baru punya 1 wallet aktif (<b className="text-text">{wallets[0]?.name}</b>). Buat 1 wallet lagi (misalnya <b className="text-text">BCA</b>, <b className="text-text">DANA</b>, atau <b className="text-text">Uang Tunai</b>) supaya bisa memindahkan saldo antar dompet.
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-line bg-white p-3 text-center">
            <div className="min-w-0 flex-1 rounded-xl bg-surface px-2.5 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted">Wallet Asal</div>
              <div className="mt-0.5 truncate text-xs font-extrabold text-[#0F172A]">{wallets[0]?.name}</div>
            </div>
            <span className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-[10px] font-extrabold text-white">
              → Pindah →
            </span>
            <div className="min-w-0 flex-1 rounded-xl border border-dashed border-primary/45 bg-primary-soft/35 px-2.5 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-primary">Wallet Tujuan</div>
              <div className="mt-0.5 truncate text-xs font-bold text-primary">Belum dibuat</div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Link
              href="/wallet/baru"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)]"
            >
              <PlusIcon size={16} />
              <span>Buat Wallet Kedua</span>
            </Link>
            <button
              type="button"
              onClick={() => setMode("expense")}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-line bg-card px-4 py-2 text-xs font-bold text-text transition hover:bg-surface"
            >
              Catat Pengeluaran Saja
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* LANGKAH 1 — Nominal */}
          <section className="rounded-3xl border border-line bg-card p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-extrabold text-white">
                1
              </span>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
                Masukkan Nominal
              </span>
            </div>

            <Field
              label="Nominal"
              error={err("amount")}
              hint="Titik ribuan otomatis (mis. 20.000). Tombol cepat di atas menambah nominal."
            >
              <div
                className={cx(
                  "flex items-center rounded-2xl border border-line bg-surface px-4 transition focus-within:bg-card focus-within:ring-4",
                  modeMeta.ring,
                )}
              >
                <span className={cx("text-lg font-extrabold", modeMeta.text)}>Rp</span>
                <input
                  name="amount"
                  inputMode="numeric"
                  autoComplete="off"
                  value={amountVal}
                  onChange={(e) => setAmountVal(formatNominalInput(e.target.value))}
                  required
                  className="w-full bg-transparent px-2.5 py-3.5 text-2xl font-extrabold text-[#0F172A] outline-none placeholder:text-muted/50 num"
                  placeholder="0"
                />
                {amountVal && (
                  <button
                    type="button"
                    onClick={() => setAmountVal("")}
                    aria-label="Hapus nominal"
                    className="-mr-2 flex size-[44px] shrink-0 items-center justify-center rounded-full text-sm font-bold text-muted hover:bg-line/70 hover:text-text"
                  >
                    ✕
                  </button>
                )}
              </div>
              <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                {[
                  [10_000, "+10rb"],
                  [25_000, "+25rb"],
                  [50_000, "+50rb"],
                  [100_000, "+100rb"],
                  [500_000, "+500rb"],
                ].map(([val, txt]) => (
                  <button
                    key={txt}
                    type="button"
                    onClick={() => addQuickAmount(val as number)}
                    className="min-h-[46px] rounded-xl border border-line bg-card px-0.5 text-[13px] font-bold text-text transition hover:border-primary/40 hover:bg-primary-soft hover:text-primary active:scale-95"
                  >
                    {txt}
                  </button>
                ))}
              </div>
              {numericAmount >= 1_000_000_000 && (
                <div className="mt-2.5 rounded-xl border border-amber-300/80 bg-[#FFFBEB] px-3 py-2 text-xs text-amber-950">
                  <b>Nominal sangat besar ({formatRupiah(numericAmount)}).</b> Pastikan jumlah nol sudah sesuai sebelum menyimpan.
                </div>
              )}
            </Field>
          </section>

          {/* LANGKAH 2 — Wallet & Kategori / Tujuan */}
          <section className="space-y-4 rounded-3xl border border-line bg-card p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-extrabold text-white">
                2
              </span>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
                {mode === "transfer" ? "Pilih Wallet Asal & Tujuan" : "Pilih Wallet & Kategori"}
              </span>
            </div>

            {mode === "transfer" ? (
              <>
                <Field label="Dari wallet (uang keluar dari sini)" error={err("fromWalletId")}>
                  <ModernSelect
                    name="fromWalletId"
                    title="Pilih wallet asal"
                    value={fromId}
                    onChange={setFromId}
                    options={wallets.map((w) => ({
                      value: w.id,
                      label: label(w),
                      hint: typeof w.balance === "number" ? `Saldo: ${formatRupiah(w.balance)}` : undefined,
                    }))}
                  />
                  {typeof fromW?.balance === "number" && (
                    <span className="mt-1.5 block text-xs font-semibold text-muted" data-amount>
                      Saldo saat ini: <b className="font-extrabold text-[#0F172A]">{formatRupiah(fromW.balance)}</b>
                    </span>
                  )}
                </Field>

                <div className="flex justify-center -my-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFromId(toId);
                      setToId(fromId);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface min-h-[44px] px-4 py-1.5 text-xs font-bold text-primary transition hover:bg-primary-soft active:scale-95"
                  >
                    <ArrowLeftRightIcon size={13} />
                    <span>Tukar asal &amp; tujuan</span>
                  </button>
                </div>

                <Field label="Ke wallet (uang masuk ke sini)" error={err("toWalletId")}>
                  <ModernSelect
                    name="toWalletId"
                    title="Pilih wallet tujuan"
                    value={toId}
                    onChange={setToId}
                    placeholder="Pilih wallet tujuan"
                    options={[
                      { value: "", label: "Pilih wallet tujuan" },
                      ...wallets.map((w) => ({
                        value: w.id,
                        label: label(w),
                        hint: typeof w.balance === "number" ? `Saldo: ${formatRupiah(w.balance)}` : undefined,
                      })),
                    ]}
                  />
                  {typeof toW?.balance === "number" && (
                    <span className="mt-1.5 block text-xs font-semibold text-muted" data-amount>
                      Saldo tujuan saat ini: <b className="font-extrabold text-[#0F172A]">{formatRupiah(toW.balance)}</b>
                    </span>
                  )}
                </Field>

                <input type="hidden" name="kind" value={effectiveKind} />
                {kindOptions && (
                  <Field
                    label="Jenis transfer pribadi ↔ usaha"
                    error={err("kind")}
                    hint="Menentukan bagaimana perpindahan ini dicatat di laporan usaha"
                  >
                    <ModernSelect
                      title="Jenis transfer"
                      ariaLabel="Jenis transfer"
                      value={effectiveKind}
                      onChange={setKind}
                      options={kindOptions.map(([v, l]) => ({ value: v, label: l }))}
                    />
                  </Field>
                )}

                <Field
                  label="Biaya admin"
                  optional
                  error={err("fee")}
                  hint="Biaya admin akan mengurangi saldo wallet asal dan dicatat sebagai pengeluaran."
                >
                  <div className="flex items-center rounded-xl border border-line bg-surface px-3.5 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
                    <span className="text-sm font-extrabold text-[#0F172A]">Rp</span>
                    <input
                      name="fee"
                      inputMode="numeric"
                      value={feeVal}
                      onChange={(e) => setFeeVal(formatNominalInput(e.target.value))}
                      className="w-full bg-transparent px-2 py-3 text-[16px] font-extrabold text-[#0F172A] outline-none num"
                      placeholder="0"
                    />
                  </div>
                </Field>

                {/* Simulasi Perubahan Saldo Real-Time */}
                {!isEdit &&
                  numericAmount > 0 &&
                  fromW &&
                  toW &&
                  fromW.id !== toW.id &&
                  typeof fromW.balance === "number" &&
                  typeof toW.balance === "number" && (
                    <div className="rounded-2xl border border-primary/20 bg-primary-soft/50 p-3.5 text-xs">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                        Simulasi Perubahan Saldo
                      </div>
                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-muted">{fromW.name}</span>
                          <span className="shrink-0 font-bold text-[#0F172A] num">
                            {formatRupiah(fromW.balance)} →{" "}
                            <span className="text-expense">
                              {formatRupiah(fromW.balance - numericAmount - numericFee)}
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-muted">{toW.name}</span>
                          <span className="shrink-0 font-bold text-[#0F172A] num">
                            {formatRupiah(toW.balance)} →{" "}
                            <span className="text-income">{formatRupiah(toW.balance + numericAmount)}</span>
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 border-t border-primary/15 pt-2 text-[11px] font-medium text-muted">
                        {numericFee > 0
                          ? `Biaya admin ${formatRupiah(numericFee)} dicatat terpisah sebagai pengeluaran.`
                          : "Total saldo seluruh wallet tetap sama (hanya berpindah tempat)."}
                      </div>
                    </div>
                  )}
              </>
            ) : (
              <>
                <Field label="Wallet" error={err("walletId")}>
                  <ModernSelect
                    name="walletId"
                    title="Pilih wallet"
                    value={walletId}
                    onChange={setWalletId}
                    options={wallets.map((w) => ({
                      value: w.id,
                      label: label(w),
                      hint: typeof w.balance === "number" ? `Saldo: ${formatRupiah(w.balance)}` : undefined,
                    }))}
                  />
                  {typeof wallet?.balance === "number" && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-xs" data-amount>
                      <span className="font-semibold text-muted">
                        Saldo saat ini:{" "}
                        <b className={cx("font-extrabold", getFinancialColor("balance", wallet.balance).text)}>
                          {formatRupiah(wallet.balance)}
                        </b>
                      </span>
                      {!isEdit && numericAmount > 0 && (
                        <span className="font-bold text-text">
                          Setelah simpan:{" "}
                          <b
                            className={cx(
                              "font-extrabold",
                              getFinancialColor(
                                "balance",
                                mode === "income" ? wallet.balance + numericAmount : wallet.balance - numericAmount,
                              ).text,
                            )}
                          >
                            {formatRupiah(
                              mode === "income" ? wallet.balance + numericAmount : wallet.balance - numericAmount,
                            )}
                          </b>
                        </span>
                      )}
                    </div>
                  )}
                </Field>

                <Field label="Kategori" error={err("categoryId")}>
                  <ModernSelect
                    name="categoryId"
                    title="Pilih kategori"
                    value={selectedCat}
                    onChange={setCategoryId}
                    placeholder="Pilih kategori"
                    required
                    options={[
                      { value: "", label: "Pilih kategori" },
                      ...cats.map((c) => ({
                        value: c.id,
                        label: c.parentName ? `${c.parentName} › ${c.name}` : c.name,
                      })),
                    ]}
                  />
                  {cats.length === 0 && (
                    <span className="mt-1.5 block text-xs leading-relaxed text-muted">
                      Belum ada kategori {mode === "income" ? "pemasukan" : "pengeluaran"} di buku ini.{" "}
                      <Link href="/kategori" className="font-bold text-primary underline">
                        Tambah kategori dulu
                      </Link>
                    </span>
                  )}
                </Field>
              </>
            )}
          </section>

          {/* LANGKAH 3 — Waktu & Detail Tambahan */}
          <section className="space-y-4 rounded-3xl border border-line bg-card p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-6 items-center justify-center rounded-full bg-surface text-[11px] font-extrabold text-muted ring-1 ring-line">
                3
              </span>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
                Waktu &amp; Keterangan
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Tanggal" error={err("date")}>
                <ModernDatePicker name="date" title="Pilih Tanggal Transaksi" value={dateVal} onChange={setDateVal} required />
              </Field>
              <Field label="Jam">
                <input type="time" name="time" defaultValue={initial.time} className={inputClass + " font-bold text-[#0F172A]"} />
              </Field>
            </div>

            <Field label="Deskripsi" optional error={err("description")}>
              <input
                name="description"
                maxLength={200}
                defaultValue={initial.description}
                className={inputClass}
                placeholder={modeMeta.placeholder}
              />
            </Field>

            {mode !== "transfer" && (
              <Field label="Catatan" optional error={err("notes")}>
                <textarea
                  name="notes"
                  maxLength={1000}
                  rows={2}
                  value={notesVal}
                  onChange={(e) => setNotesVal(e.target.value)}
                  className={inputClass}
                  placeholder="Tambahkan detail tambahan jika diperlukan"
                />
              </Field>
            )}
          </section>

          <button
            type="submit"
            disabled={pending}
            aria-busy={pending || undefined}
            className={cx(
              "inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-[15px] font-bold transition-all duration-150 disabled:pointer-events-none",
              pending ? "btn-loading-3d opacity-95" : "disabled:opacity-50",
              modeMeta.submit,
            )}
          >
            {pending ? (
              <span className="inline-flex items-center gap-1.5" aria-hidden>
                <span className="kf-3d-coin inline-flex size-5 items-center justify-center rounded-md bg-white/20 p-0.5 ring-1 ring-white/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/icon.svg" alt="" className="size-full rounded-[3px] object-contain" />
                </span>
                <SpinnerIcon size={16} />
              </span>
            ) : (
              <CheckIcon size={18} />
            )}
            <span>{pending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : modeMeta.label}</span>
          </button>

          {!isEdit && <MiniTutorial kind={mode === "transfer" ? "transfer" : "transaction"} />}
        </>
      )}
    </form>
  );
}
