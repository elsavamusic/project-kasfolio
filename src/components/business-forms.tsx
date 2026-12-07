"use client";
import { useActionState } from "react";
import { createBusinessAction, renameWorkspaceAction, type ActionResult } from "@/app/actions";
import { Alert, Button, Field, inputClass } from "./ui";

export function NewBusinessForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(createBusinessAction, {});
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-line bg-card p-4">
      <div className="font-semibold">Tambah usaha</div>
      <p className="text-xs text-muted">Setiap usaha punya buku sendiri: wallet, kategori, dan laporan laba rugi terpisah dari uang pribadi.</p>
      <Field label="Nama usaha" error={state.error}>
        <input name="name" required maxLength={50} className={inputClass} placeholder="Contoh: Warung Kopi" />
      </Field>
      <Button type="submit" disabled={pending}>{pending ? "Membuat..." : "Buat usaha"}</Button>
    </form>
  );
}

export function RenameWorkspaceForm({ workspaceId, name }: { workspaceId: string; name: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(renameWorkspaceAction, {});
  return (
    <form action={action} className="space-y-2">
      {state.error && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone="success">{state.message}</Alert>}
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <div className="flex gap-2">
        <input name="name" defaultValue={name} required maxLength={50} className={inputClass} aria-label="Nama usaha" />
        <Button type="submit" variant="secondary" disabled={pending}>Ganti nama</Button>
      </div>
    </form>
  );
}
