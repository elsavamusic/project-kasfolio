"use client";
import { useActionState, useMemo, useState } from "react";
import { payDebtAction, saveDebtAction, type ActionResult } from "@/app/actions";
import { formatNominalInput, formatRupiah } from "@/lib/money";
import { ModernDatePicker } from "./modern-date-picker";
import { ModernSelect } from "./modern-select";
import { Alert, Button, Field, cx, inputClass } from "./ui";
import type { CategoryOption, WalletOption } from "./tx-form";

type WsOption = { id: string; name: string };

export function DebtForm({
  workspaces, defaultDate, defaultKind = "receivable", initial,
}: {
  workspaces: WsOption[];
  defaultDate: string;
  defaultKind?: "receivable" | "payable";
  initial?: { id: string; version: number; kind: "receivable" | "payable"; contactName: string; amount: number; description: string | null; issuedOn: string; dueOn: string | null };
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveDebtAction, {});
  const [kind, setKind] = useState(initial?.kind ?? defaultKind);
  const [amountVal, setAmountVal] = useState(initial ? formatNominalInput(initial.amount) : "");
  const err = (f: string) => (state.field === f ? state.error : undefined);
  return (
    <form action={action} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      {initial && <input type="hidden" name="version" value={initial.version} />}
      <input type="hidden" name="kind" value={kind} />
      {!initial && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-line/60 p-1">
          {(["receivable", "payable"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setKind(k)}
              className={cx("rounded-lg py-2 text-sm font-semibold", kind === k ? "bg-card shadow" : "text-muted")}>
              {k === "receivable" ? "Piutang (orang berhutang ke saya)" : "Hutang (saya berhutang)"}
            </button>
          ))}
        </div>
      )}
      {state.error && !state.field && <Alert>{state.error}</Alert>}
      {!initial && workspaces.length > 1 && (
        <Field label="Buku" error={err("workspaceId")}>
          <ModernSelect
            name="workspaceId"
            title="Pilih buku"
            defaultValue={workspaces[0]?.id}
            options={workspaces.map((w) => ({ value: w.id, label: w.name }))}
          />
        </Field>
      )}
      {!initial && workspaces.length === 1 && <input type="hidden" name="workspaceId" value={workspaces[0].id} />}
      <Field label={kind === "receivable" ? "Siapa yang berhutang?" : "Berhutang ke siapa?"} error={err("contactName")}>
        <input name="contactName" required maxLength={80} defaultValue={initial?.contactName} className={inputClass} placeholder="Contoh: Pak Andi" />
      </Field>
      <Field label="Nominal" error={err("amount")} hint="Mencatat hutang/piutang tidak mengubah saldo wallet">
        <div className="flex items-center rounded-xl border border-line bg-surface px-3.5 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
          <span className="text-sm font-extrabold text-[#0F172A]">Rp</span>
          <input
            name="amount"
            inputMode="numeric"
            required
            value={amountVal}
            onChange={(e) => setAmountVal(formatNominalInput(e.target.value))}
            className="w-full bg-transparent px-2 py-3 text-base font-extrabold text-[#0F172A] outline-none num"
            placeholder="0"
          />
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tanggal" error={err("issuedOn")}>
          <ModernDatePicker name="issuedOn" title="Pilih Tanggal" defaultValue={initial?.issuedOn ?? defaultDate} required />
        </Field>
        <Field label="Jatuh tempo (opsional)" error={err("dueOn")}>
          <ModernDatePicker name="dueOn" title="Pilih Jatuh Tempo" defaultValue={initial?.dueOn ?? ""} clearable placeholder="Opsional" />
        </Field>
      </div>
      <Field label="Keterangan (opsional)" error={err("description")}>
        <input name="description" maxLength={200} defaultValue={initial?.description ?? ""} className={inputClass} placeholder="Contoh: 3 dus kopi" />
      </Field>
      <Button type="submit" disabled={pending} className="w-full py-3">{pending ? "Menyimpan..." : "Simpan"}</Button>
    </form>
  );
}

export function PayDebtForm({
  debtId, kind, remaining, wallets, categories, defaultDate, idempotencyKey,
}: {
  debtId: string;
  kind: "receivable" | "payable";
  remaining: number;
  wallets: WalletOption[];
  categories: CategoryOption[];
  defaultDate: string;
  idempotencyKey: string;
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(payDebtAction, {});
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [payVal, setPayVal] = useState(formatNominalInput(remaining));
  const type = kind === "receivable" ? "income" : "expense";
  const wallet = wallets.find((w) => w.id === walletId);
  const cats = useMemo(() => categories.filter((c) => c.kind === type && c.workspaceId === wallet?.workspaceId), [categories, type, wallet?.workspaceId]);
  const defaultCat = cats.find((c) => c.name === (kind === "receivable" ? "Penerimaan Piutang" : ""))?.id ?? "";
  const err = (f: string) => (state.field === f ? state.error : undefined);
  if (wallets.length === 0) return <Alert tone="info">Belum ada wallet aktif di buku ini. Tambahkan wallet dulu.</Alert>;
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-line bg-card p-4">
      <div className="font-semibold">{kind === "receivable" ? "Catat pembayaran diterima" : "Catat pembayaran hutang"}</div>
      <p className="text-xs text-muted">
        Sisa {formatRupiah(remaining)}. Pembayaran dicatat sebagai {kind === "receivable" ? "pemasukan" : "pengeluaran"} di wallet yang dipilih.
      </p>
      {state.error && !state.field && <Alert>{state.error}</Alert>}
      <input type="hidden" name="debtId" value={debtId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <Field label="Nominal" error={err("amount")}>
        <div className="flex items-center rounded-xl border border-line bg-surface px-3.5 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
          <span className="text-sm font-extrabold text-[#0F172A]">Rp</span>
          <input
            name="amount"
            inputMode="numeric"
            required
            value={payVal}
            onChange={(e) => setPayVal(formatNominalInput(e.target.value))}
            className="w-full bg-transparent px-2 py-3 text-base font-extrabold text-[#0F172A] outline-none num"
          />
        </div>
      </Field>
      <Field label={kind === "receivable" ? "Masuk ke wallet" : "Dibayar dari wallet"} error={err("walletId")}>
        <ModernSelect
          name="walletId"
          title="Pilih wallet"
          value={walletId}
          onChange={setWalletId}
          options={wallets.map((w) => ({ value: w.id, label: w.name }))}
        />
      </Field>
      <Field label="Kategori" error={err("categoryId")}>
        <ModernSelect
          name="categoryId"
          title="Pilih kategori"
          required
          defaultValue={defaultCat}
          key={walletId}
          placeholder="Pilih kategori"
          options={[
            { value: "", label: "Pilih kategori" },
            ...cats.map((c) => ({ value: c.id, label: c.parentName ? `${c.parentName} › ${c.name}` : c.name })),
          ]}
        />
      </Field>
      <Field label="Tanggal" error={err("date")}>
        <ModernDatePicker name="date" title="Pilih Tanggal Bayar" defaultValue={defaultDate} required />
      </Field>
      <Button type="submit" disabled={pending}>{pending ? "Menyimpan..." : "Simpan pembayaran"}</Button>
    </form>
  );
}
