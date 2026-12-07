"use client";
import { useActionState } from "react";
import { adjustWalletAction, saveWalletAction, type ActionResult } from "@/app/actions";
import { Alert, Button, Field, WALLET_TYPE_LABEL, inputClass } from "./ui";

const COLORS = ["#2563EB", "#16A34A", "#DC2626", "#F59E0B", "#7C3AED", "#0EA5E9", "#EC4899", "#64748B"];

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
  const err = (f: string) => (state.field === f ? state.error : undefined);
  return (
    <form action={action} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      {state.error && !state.field && <Alert>{state.error}</Alert>}
      <Field label="Nama wallet" error={err("name")} hint="Bebas, contoh: BCA, Cash Laci, GoPay">
        <input name="name" required maxLength={50} defaultValue={initial?.name} className={inputClass} />
      </Field>
      <Field label="Jenis">
        <select name="walletType" defaultValue={initial?.walletType ?? "bank"} className={inputClass}>
          {Object.entries(WALLET_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      {!initial && workspaces.length > 1 && (
        <Field label="Workspace">
          <select name="workspaceId" className={inputClass}>
            {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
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
        <legend className="mb-1 text-sm font-medium">Warna</legend>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c, i) => (
            <label key={c} className="cursor-pointer">
              <input type="radio" name="color" value={c} defaultChecked={initial ? initial.color === c : i === 0} className="peer sr-only" />
              <span className="block size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-primary" style={{ background: c }} />
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="includeInTotal" defaultChecked={initial?.includeInTotal ?? true} />
        Hitung di total saldo
      </label>
      <Field label="Catatan (opsional)">
        <textarea name="notes" rows={2} defaultValue={initial?.notes ?? ""} className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Menyimpan..." : "Simpan wallet"}</Button>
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
