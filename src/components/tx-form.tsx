"use client";
import { useActionState, useEffect, useMemo, useState } from "react";
import { saveTransactionAction, type ActionResult } from "@/app/actions";
import { formatNominalInput, formatRupiah } from "@/lib/money";
import { ModernDatePicker } from "./modern-date-picker";
import { ModernSelect } from "./modern-select";
import { Alert, Field, cx, inputClass } from "./ui";
import { notifyPopup } from "./validation-popup";

export type WalletOption = { id: string; name: string; balance?: number; workspaceId: string; workspaceName: string; workspaceType?: "personal" | "business" };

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
export type CategoryOption = { id: string; name: string; kind: "income" | "expense"; workspaceId: string; parentName?: string };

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

export function TxForm({
  wallets, categories, initial, idempotencyKey, lockMode, showWorkspace,
}: {
  wallets: WalletOption[];
  categories: CategoryOption[];
  initial: TxFormInitial;
  idempotencyKey?: string;
  lockMode?: boolean;
  showWorkspace?: boolean;
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveTransactionAction, {});
  useEffect(() => {
    if (state.error) {
      notifyPopup({ tone: "error", title: "Transaksi Belum Bisa Disimpan", message: state.error });
    }
  }, [state]);
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [amountVal, setAmountVal] = useState<string>(initial.amount ? formatNominalInput(initial.amount) : "");
  const [feeVal, setFeeVal] = useState<string>(initial.fee ? formatNominalInput(initial.fee) : "");
  const [dateVal, setDateVal] = useState<string>(initial.date);
  const [walletId, setWalletId] = useState(initial.walletId ?? wallets[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(initial.categoryId ?? "");
  const [fromId, setFromId] = useState(initial.walletId ?? wallets[0]?.id ?? "");
  const [toId, setToId] = useState(initial.toWalletId ?? wallets.find((w) => w.id !== (initial.walletId ?? wallets[0]?.id))?.id ?? wallets[1]?.id ?? "");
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
  const err = (f: string) => (state.field === f ? state.error : undefined);
  const label = (w: WalletOption) => (showWorkspace ? `${w.name} (${w.workspaceName})` : w.name);

  const addQuickAmount = (delta: number) => {
    const clean = Number(amountVal.replace(/[^\d]/g, "")) || 0;
    setAmountVal(formatNominalInput(clean + delta));
  };

  const modeAccent =
    mode === "expense"
      ? {
          ring: "focus-within:border-expense focus-within:ring-expense/15",
          text: "text-expense",
          submit:
            "border-b-[3px] border-[#B9123B] bg-gradient-to-b from-[#F43F5E] to-expense text-white shadow-[0_5px_16px_rgba(225,29,72,0.28)] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(225,29,72,0.38)] active:translate-y-[2px] active:border-b-0",
          label: "Simpan Pengeluaran",
        }
      : mode === "income"
        ? {
            ring: "focus-within:border-income focus-within:ring-income/15",
            text: "text-income",
            submit:
              "border-b-[3px] border-[#047857] bg-gradient-to-b from-[#10B981] to-income text-white shadow-[0_5px_16px_rgba(5,150,105,0.28)] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(5,150,105,0.38)] active:translate-y-[2px] active:border-b-0",
            label: "Simpan Pemasukan",
          }
        : {
            ring: "focus-within:border-primary focus-within:ring-primary/15",
            text: "text-primary",
            submit:
              "border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary text-white shadow-[0_5px_16px_rgba(10,104,244,0.28)] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(10,104,244,0.38)] active:translate-y-[2px] active:border-b-0",
            label: "Simpan Transfer",
          };

  if (wallets.length === 0) {
    return <Alert tone="info">Belum ada wallet aktif. Tambahkan wallet dulu di menu Wallet.</Alert>;
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      {initial.transferId && <input type="hidden" name="transferId" value={initial.transferId} />}
      {initial.version !== undefined && <input type="hidden" name="version" value={initial.version} />}
      {idempotencyKey && <input type="hidden" name="idempotencyKey" value={idempotencyKey} />}

      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-surface p-1.5">
        {(["expense", "income", "transfer"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            disabled={lockMode && m !== mode}
            onClick={() => setMode(m)}
            className={cx(
              "rounded-xl py-2.5 text-sm font-bold transition active:scale-[0.98] disabled:opacity-40",
              mode === m
                ? m === "expense"
                  ? "bg-expense text-white shadow-xs"
                  : m === "income"
                    ? "bg-income text-white shadow-xs"
                    : "bg-primary text-white shadow-xs"
                : "text-muted hover:text-text",
            )}
          >
            {m === "expense" ? "Keluar" : m === "income" ? "Masuk" : "Transfer"}
          </button>
        ))}
      </div>

      {state.error && !state.field && <Alert>{state.error}</Alert>}

      <Field label="Nominal" error={err("amount")} hint="Otomatis pemisah titik ribuan (mis. 2.000, 20.000) atau ketuk tombol cepat">
        <div className={cx("flex items-center rounded-2xl border border-line bg-surface px-4 transition focus-within:bg-card focus-within:ring-4", modeAccent.ring)}>
          <span className={cx("text-lg font-extrabold", modeAccent.text)}>Rp</span>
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
              className="rounded-full bg-line/70 px-2 py-0.5 text-xs font-bold text-muted hover:text-text"
            >
              ✕
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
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
              className="rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold text-muted transition hover:border-primary/40 hover:bg-primary-soft hover:text-primary active:scale-95"
            >
              {txt}
            </button>
          ))}
        </div>
      </Field>

      {mode === "transfer" ? (
        <>
          <Field label="Dari wallet" error={err("fromWalletId")}>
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
              className="rounded-full border border-line bg-surface px-3.5 py-1 text-xs font-bold text-primary transition hover:bg-primary-soft active:scale-95"
            >
              ⇅ Tukar asal &amp; tujuan
            </button>
          </div>
          <Field label="Ke wallet" error={err("toWalletId")}>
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
                Saldo tujuan: <b className="font-extrabold text-[#0F172A]">{formatRupiah(toW.balance)}</b>
              </span>
            )}
          </Field>
          <input type="hidden" name="kind" value={effectiveKind} />
          {kindOptions && (
            <Field label="Jenis transfer pribadi ↔ usaha" error={err("kind")} hint="Menentukan bagaimana uang ini dicatat di laporan usaha">
              <ModernSelect
                title="Jenis transfer"
                ariaLabel="Jenis transfer"
                value={effectiveKind}
                onChange={setKind}
                options={kindOptions.map(([v, l]) => ({ value: v, label: l }))}
              />
            </Field>
          )}
          <Field label="Biaya admin (opsional)" error={err("fee")} hint="Dicatat sebagai pengeluaran terpisah di wallet asal">
            <div className="flex items-center rounded-xl border border-line bg-surface px-3.5 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
              <span className="text-sm font-extrabold text-[#0F172A]">Rp</span>
              <input
                name="fee"
                inputMode="numeric"
                value={feeVal}
                onChange={(e) => setFeeVal(formatNominalInput(e.target.value))}
                className="w-full bg-transparent px-2 py-3 text-base font-extrabold text-[#0F172A] outline-none num"
                placeholder="0"
              />
            </div>
          </Field>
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
              <span className="mt-1.5 block text-xs font-semibold text-muted" data-amount>
                Saldo wallet saat ini: <b className={cx("font-extrabold", wallet.balance < 0 ? "text-expense" : "text-[#0F172A]")}>{formatRupiah(wallet.balance)}</b>
              </span>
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
          </Field>
        </>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Tanggal" error={err("date")}>
          <ModernDatePicker name="date" title="Pilih Tanggal Transaksi" value={dateVal} onChange={setDateVal} required />
        </Field>
        <Field label="Jam">
          <input type="time" name="time" defaultValue={initial.time} className={inputClass + " font-bold text-[#0F172A]"} />
        </Field>
      </div>

      <Field label="Deskripsi (opsional)" error={err("description")}>
        <input name="description" maxLength={200} defaultValue={initial.description} className={inputClass} placeholder="Contoh: Makan siang" />
      </Field>

      {mode !== "transfer" && (
        <Field label="Catatan (opsional)" error={err("notes")}>
          <textarea name="notes" maxLength={1000} rows={2} defaultValue={initial.notes} className={inputClass} />
        </Field>
      )}

      <button
        type="submit"
        disabled={pending}
        className={cx(
          "min-h-[48px] w-full rounded-2xl px-4 py-3.5 text-[15px] font-bold transition-all duration-150 disabled:pointer-events-none disabled:opacity-50",
          modeAccent.submit,
        )}
      >
        {pending ? "Menyimpan..." : initial.id || initial.transferId ? "Simpan Perubahan" : modeAccent.label}
      </button>
    </form>
  );
}
