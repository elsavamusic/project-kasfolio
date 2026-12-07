"use client";
import { useActionState, useEffect, useState } from "react";
import { adjustWalletAction, saveWalletAction, type ActionResult } from "@/app/actions";
import { ModernSelect } from "./modern-select";
import { Alert, Button, Field, WALLET_TYPE_LABEL, cx, inputClass } from "./ui";
import { notifyPopup } from "./validation-popup";

const COLORS = ["#0A68F4", "#059669", "#E11D48", "#F59E0B", "#7C3AED", "#0EA5E9", "#EC4899", "#475569"];

export function WalletForm({
  workspaces, initial, defaultDate,
}: {
  workspaces: Array<{ id: string; name: string }>;
  defaultDate: string;
  initial?: {
    id: string; name: string; walletType: string; openingBalance: number; openingDate: string;
    includeInTotal: boolean; color: string; notes: string | null; workspaceId: string;
  };
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveWalletAction, {});
  useEffect(() => {
    if (state.error) {
      notifyPopup({ tone: "error", title: "Wallet Belum Bisa Disimpan", message: state.error });
    }
  }, [state]);
  const [walletType, setWalletType] = useState(initial?.walletType ?? "bank");
  const [color, setColor] = useState(initial?.color ?? COLORS[0]);
  const [namePreview, setNamePreview] = useState(initial?.name ?? "");
  const err = (f: string) => (state.field === f ? state.error : undefined);
  return (
    <form action={action} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="walletType" value={walletType} />
      <input type="hidden" name="color" value={color} />
      {state.error && !state.field && <Alert>{state.error}</Alert>}

      {/* Live preview kartu wallet */}
      <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold text-white shadow-xs" style={{ background: color }}>
          {(namePreview.trim()[0] || "W").toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold text-text">{namePreview.trim() || "Nama Wallet Baru"}</div>
          <div className="text-xs font-medium text-muted">{WALLET_TYPE_LABEL[walletType] ?? "Bank"}</div>
        </div>
      </div>

      <Field label="Nama wallet" error={err("name")} hint="Bebas, contoh: BCA, Cash Laci, GoPay">
        <input
          name="name"
          required
          maxLength={50}
          value={namePreview}
          onChange={(e) => setNamePreview(e.target.value)}
          placeholder="Contoh: BCA Utama"
          className={inputClass}
        />
      </Field>

      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-text/90">Jenis wallet</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(WALLET_TYPE_LABEL).map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => setWalletType(v)}
              className={cx(
                "rounded-full border px-3.5 py-2 text-xs font-bold transition active:scale-95",
                walletType === v
                  ? "border-primary bg-primary text-white shadow-[0_2px_8px_rgba(10,104,244,0.22)]"
                  : "border-line bg-surface text-muted hover:border-primary/35 hover:text-text",
              )}
            >
              {l}
            </button>
          ))}
        </div>
      </fieldset>

      {!initial && workspaces.length > 1 && (
        <Field label="Workspace">
          <ModernSelect
            name="workspaceId"
            title="Pilih buku / workspace"
            defaultValue={workspaces[0]?.id}
            options={workspaces.map((w) => ({ value: w.id, label: w.name }))}
          />
        </Field>
      )}
      {!initial && workspaces.length === 1 && <input type="hidden" name="workspaceId" value={workspaces[0].id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Saldo awal" error={err("openingBalance")} hint="Kartu kredit boleh minus">
          <input name="openingBalance" inputMode="decimal" defaultValue={initial ? String(initial.openingBalance) : ""} placeholder="0" className={inputClass} />
        </Field>
        <Field label="Per tanggal" error={err("openingDate")}>
          <input type="date" name="openingDate" required defaultValue={initial?.openingDate ?? defaultDate} className={inputClass} />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-text/90">Warna identitas</legend>
        <div className="flex flex-wrap gap-2.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Pilih warna ${c}`}
              className={cx(
                "size-9 rounded-full transition active:scale-90",
                color === c ? "ring-2 ring-primary ring-offset-2" : "opacity-80 hover:opacity-100",
              )}
              style={{ background: c }}
            />
          ))}
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm font-medium text-text">
        <input type="checkbox" name="includeInTotal" defaultChecked={initial?.includeInTotal ?? true} className="size-4 accent-primary" />
        <span>Hitung di total saldo Beranda</span>
      </label>
      <Field label="Catatan (opsional)">
        <textarea name="notes" rows={2} defaultValue={initial?.notes ?? ""} placeholder="Nomor rekening singkat atau fungsi wallet..." className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full py-3.5">{pending ? "Menyimpan..." : "Simpan Wallet"}</Button>
    </form>
  );
}

export function AdjustForm({ walletId }: { walletId: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(adjustWalletAction, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="walletId" value={walletId} />
      {state.error && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone="success">{state.message}</Alert>}
      <Field label="Saldo sebenarnya (sesuai mutasi/dompet)">
        <input name="actualBalance" inputMode="decimal" required className={inputClass} />
      </Field>
      <Field label="Alasan" hint="Wajib, contoh: selisih setelah cek mutasi">
        <input name="reason" required maxLength={200} className={inputClass} />
      </Field>
      <Button type="submit" variant="secondary" disabled={pending}>{pending ? "Menyimpan..." : "Sesuaikan saldo"}</Button>
    </form>
  );
}
