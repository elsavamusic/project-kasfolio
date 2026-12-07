"use client";
import { useActionState } from "react";
import { updateProfileAction, type ActionResult } from "@/app/actions";
import { Alert, Button, Field, inputClass } from "./ui";

const ZONES = [
  ["Asia/Jakarta", "WIB (Jakarta)"],
  ["Asia/Makassar", "WITA (Makassar)"],
  ["Asia/Jayapura", "WIT (Jayapura)"],
];

export function ProfileForm({ name, email, timezone }: { name: string; email: string; timezone: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(updateProfileAction, {});
  return (
    <form action={action} className="space-y-4">
      {state.error && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone="success">{state.message}</Alert>}
      <Field label="Email"><input value={email} disabled className={inputClass + " opacity-70"} /></Field>
      <Field label="Nama"><input name="name" defaultValue={name} required maxLength={80} className={inputClass} /></Field>
      <Field label="Zona waktu" hint="Menentukan batas 'hari ini' dan 'bulan ini' di laporan">
        <select name="timezone" defaultValue={timezone} className={inputClass}>
          {ZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      <Button type="submit" disabled={pending}>{pending ? "Menyimpan..." : "Simpan"}</Button>
    </form>
  );
}
