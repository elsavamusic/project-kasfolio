"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Alert, Button, Field, inputClass } from "./ui";

/** Menerjemahkan kode error Better Auth ke Bahasa Indonesia. */
function pesan(err: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!err) return "Terjadi kesalahan. Coba lagi.";
  switch (err.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Email atau password salah.";
    case "EMAIL_NOT_VERIFIED":
      return "Email belum diverifikasi. Cek kotak masuk email kamu (juga folder spam).";
    case "ACCOUNT_LOCKED":
      return err.message ?? "Terlalu banyak percobaan gagal. Coba lagi nanti.";
    case "SIGNUP_RESTRICTED":
      return "Pendaftaran saat ini khusus undangan.";
    case "PASSWORD_TOO_SHORT":
      return "Password minimal 8 karakter.";
    case "PASSWORD_TOO_LONG":
      return "Password terlalu panjang.";
    case "INVALID_EMAIL":
      return "Format email tidak valid.";
    case "INVALID_TOKEN":
      return "Link sudah tidak berlaku atau sudah dipakai. Minta link baru.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Email sudah digunakan.";
  }
  if (err.status === 429) return err.message?.startsWith("Terlalu") ? err.message : "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  return "Terjadi kesalahan. Coba lagi.";
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const [unverified, setUnverified] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    setLoading(true);
    setError(null);
    setUnverified(null);
    const { error } = await authClient.signIn.email({ email, password: String(fd.get("password") ?? "") });
    setLoading(false);
    if (error) {
      setError(pesan(error));
      if (error.code === "EMAIL_NOT_VERIFIED") setUnverified(email);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  async function resend() {
    if (!unverified) return;
    await authClient.sendVerificationEmail({ email: unverified, callbackURL: "/" });
    setError("Link verifikasi baru sudah dikirim. Cek email kamu.");
    setUnverified(null);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {params.get("reset") === "ok" && <Alert tone="success">Password berhasil diganti. Silakan masuk.</Alert>}
      {error && <Alert>{error}</Alert>}
      {unverified && (
        <button type="button" onClick={resend} className="text-sm text-primary underline">
          Kirim ulang email verifikasi
        </button>
      )}
      <Field label="Email">
        <input name="email" type="email" required autoComplete="email" className={inputClass} />
      </Field>
      <Field label="Password">
        <div className="relative">
          <input name="password" type={show ? "text" : "password"} required autoComplete="current-password" className={inputClass + " pr-16"} />
          <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-2 text-sm text-muted">
            {show ? "Sembunyi" : "Lihat"}
          </button>
        </div>
      </Field>
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Memproses..." : "Masuk"}
      </Button>
      <div className="flex justify-between text-sm">
        <Link href="/lupa-password" className="text-primary">Lupa password?</Link>
        <Link href="/daftar" className="text-primary">Belum punya akun? Daftar</Link>
      </div>
    </form>
  );
}

export function RegisterForm() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    if (!name) return setError("Nama wajib diisi.");
    if (password.length < 8) return setError("Password minimal 8 karakter.");
    if (password !== String(fd.get("password2") ?? "")) return setError("Konfirmasi password tidak sama.");
    if (!fd.get("agree")) return setError("Centang persetujuan syarat & ketentuan dulu.");
    setLoading(true);
    setError(null);
    const { error } = await authClient.signUp.email({ name, email, password, callbackURL: "/" });
    setLoading(false);
    if (error) return setError(pesan(error));
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className="space-y-4 text-center">
        <Alert tone="success">Hampir selesai!</Alert>
        <p>
          Kami mengirim link verifikasi ke <b>{sentTo}</b>. Buka email itu dan klik linknya untuk mengaktifkan akun.
        </p>
        <p className="text-sm text-muted">Tidak ada email? Cek folder spam, atau coba masuk untuk mengirim ulang.</p>
        <Link href="/login" className="text-primary">Ke halaman masuk</Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <Field label="Nama">
        <input name="name" required maxLength={80} autoComplete="name" className={inputClass} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" required autoComplete="email" className={inputClass} />
      </Field>
      <Field label="Password" hint="Minimal 8 karakter">
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
      </Field>
      <Field label="Ulangi password">
        <input name="password2" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" className="mt-1" />
        <span>Saya setuju dengan syarat & ketentuan serta kebijakan privasi Kasfolio.</span>
      </label>
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Memproses..." : "Daftar"}
      </Button>
      <p className="text-center text-sm">
        Sudah punya akun? <Link href="/login" className="text-primary">Masuk</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setLoading(true);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setLoading(false);
    // Pesan sama untuk email terdaftar maupun tidak, supaya tidak membocorkan data (TC-148).
    if (error && error.status === 429) return setError(pesan(error));
    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <Alert tone="success">Permintaan diterima.</Alert>
        <p>Kalau email itu terdaftar, link untuk membuat password baru sudah dikirim. Link berlaku 1 jam.</p>
        <Link href="/login" className="text-primary">Kembali ke halaman masuk</Link>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-sm text-muted">Masukkan email akun kamu. Kami kirimkan link untuk membuat password baru.</p>
      {error && <Alert>{error}</Alert>}
      <Field label="Email">
        <input name="email" type="email" required autoComplete="email" className={inputClass} />
      </Field>
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Mengirim..." : "Kirim link reset"}
      </Button>
      <p className="text-center text-sm">
        <Link href="/login" className="text-primary">Kembali</Link>
      </p>
    </form>
  );
}

export function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token");
  const [error, setError] = useState<string | null>(params.get("error") ? "Link sudah tidak berlaku atau sudah dipakai. Minta link baru." : null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    if (password.length < 8) return setError("Password minimal 8 karakter.");
    if (password !== String(fd.get("password2") ?? "")) return setError("Konfirmasi password tidak sama.");
    if (!token) return setError("Link tidak lengkap. Minta link baru.");
    setLoading(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setLoading(false);
    if (error) return setError(pesan(error));
    router.replace("/login?reset=ok");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {!token || params.get("error") ? (
        <Link href="/lupa-password" className="text-primary">Minta link baru</Link>
      ) : (
        <>
          <Field label="Password baru" hint="Minimal 8 karakter">
            <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
          </Field>
          <Field label="Ulangi password baru">
            <input name="password2" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
          </Field>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Menyimpan..." : "Simpan password baru"}
          </Button>
        </>
      )}
    </form>
  );
}
