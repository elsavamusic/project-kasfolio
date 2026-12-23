"use client";
import { useState } from "react";
import { updateProfileAction } from "@/app/actions";
import { authClient } from "@/lib/auth-client";
import { ModernSelect } from "./modern-select";
import { Alert, Button, Field, inputClass } from "./ui";
import { useSafeForm } from "./use-safe-form";

const ZONES = [
  ["Asia/Jakarta", "WIB (Jakarta)"],
  ["Asia/Makassar", "WITA (Makassar)"],
  ["Asia/Jayapura", "WIT (Jayapura)"],
];

export function ProfileForm({ name, email, timezone }: { name: string; email: string; timezone: string }) {
  const { state, pending, formProps, err } = useSafeForm(updateProfileAction);
  const isQuickUser = email.endsWith("@local.kasfolio");
  const displayId = isQuickUser ? `@${email.replace("@local.kasfolio", "")}` : email;
  return (
    <form {...formProps} className="space-y-4">
      <div className="font-bold text-text">Informasi Profil</div>
      {state.error && !state.field && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone="success">{state.message}</Alert>}
      <Field label={isQuickUser ? "Username akses cepat" : "Email"}>
        <input value={displayId} disabled className={inputClass + " opacity-70"} />
      </Field>
      <Field label="Nama tampilan" error={err("name")}><input name="name" defaultValue={name} required maxLength={80} className={inputClass} /></Field>
      <Field label="Zona waktu" error={err("timezone")} hint="Menentukan batas 'hari ini' dan 'bulan ini' di laporan">
        <ModernSelect
          name="timezone"
          title="Pilih zona waktu"
          defaultValue={timezone}
          options={ZONES.map(([v, l]) => ({ value: v, label: l }))}
        />
      </Field>
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Menyimpan..." : "Simpan Profil"}
      </Button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const currentPassword = String(fd.get("currentPassword") ?? "");
    const newPassword = String(fd.get("newPassword") ?? "");
    const confirmPassword = String(fd.get("confirmPassword") ?? "");
    const revokeOthers = Boolean(fd.get("revokeOthers"));

    setError(null);
    setSuccess(null);
    if (newPassword.length < 8) return setError("Password baru minimal 8 karakter.");
    if (newPassword !== confirmPassword) return setError("Konfirmasi password baru tidak cocok.");
    if (newPassword === currentPassword) return setError("Password baru harus berbeda dari password saat ini.");

    setLoading(true);
    const { error: err } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: revokeOthers,
    });
    setLoading(false);

    if (err) {
      if (err.code === "INVALID_PASSWORD") return setError("Password saat ini salah.");
      if (err.code === "PASSWORD_TOO_SHORT") return setError("Password baru minimal 8 karakter.");
      return setError(err.message || "Gagal mengganti password. Coba lagi.");
    }

    form.reset();
    setSuccess("Password berhasil diperbarui.");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="font-bold text-text">Keamanan &amp; Ganti Password</div>
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="min-h-[44px] px-2 text-xs font-bold text-primary hover:underline"
        >
          {show ? "Sembunyikan" : "Lihat karakter"}
        </button>
      </div>
      {error && <Alert>{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      <Field label="Password saat ini">
        <input
          name="currentPassword"
          type={show ? "text" : "password"}
          required
          autoComplete="current-password"
          className={inputClass}
        />
      </Field>
      <Field label="Password baru" hint="Minimal 8 karakter">
        <input
          name="newPassword"
          type={show ? "text" : "password"}
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </Field>
      <Field label="Ulangi password baru">
        <input
          name="confirmPassword"
          type={show ? "text" : "password"}
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </Field>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-xs font-medium text-text">
        <input type="checkbox" name="revokeOthers" defaultChecked />
        <span>Keluarkan sesi login di perangkat lain secara otomatis</span>
      </label>
      <Button type="submit" disabled={loading} className="w-full sm:w-auto">
        {loading ? "Memperbarui..." : "Ganti Password"}
      </Button>
    </form>
  );
}
