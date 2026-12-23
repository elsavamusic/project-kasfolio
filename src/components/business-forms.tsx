"use client";
import { createBusinessAction, renameWorkspaceAction } from "@/app/actions";
import { Alert, Button, Field, inputClass } from "./ui";
import { useSafeForm } from "./use-safe-form";

export function NewBusinessForm() {
  const { state, pending, formProps, err } = useSafeForm(createBusinessAction);
  return (
    <form {...formProps} className="space-y-3 rounded-2xl border border-line bg-card p-4">
      <div className="font-semibold">Tambah usaha</div>
      <p className="text-xs text-muted">Setiap usaha punya buku sendiri: wallet, kategori, dan laporan laba rugi terpisah dari uang pribadi.</p>
      {state.error && !state.field && <Alert>{state.error}</Alert>}
      <Field label="Nama usaha" error={err("name")}>
        <input name="name" required maxLength={50} className={inputClass} placeholder="Contoh: Warung Kopi" />
      </Field>
      <Button type="submit" disabled={pending}>{pending ? "Membuat..." : "Buat usaha"}</Button>
    </form>
  );
}

export function RenameWorkspaceForm({ workspaceId, name }: { workspaceId: string; name: string }) {
  const { state, pending, formProps, err } = useSafeForm(renameWorkspaceAction);
  return (
    <form {...formProps} className="space-y-2">
      {(err("name") || (state.error && !state.field)) && <Alert>{err("name") ?? state.error}</Alert>}
      {state.message && <Alert tone="success">{state.message}</Alert>}
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <div className="flex gap-2">
        <input name="name" defaultValue={name} required maxLength={50} className={inputClass} aria-label="Nama usaha" />
        <Button type="submit" variant="secondary" disabled={pending}>Ganti nama</Button>
      </div>
    </form>
  );
}
