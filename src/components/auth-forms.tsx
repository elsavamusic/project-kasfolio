"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Alert, Button, Field, inputClass } from "./ui";
import { notifyPopup } from "./validation-popup";

/**
 * Ubah ke `true` saat ingin mengaktifkan kembali login & pendaftaran via Gmail / Email.
 * Saat `false`, aplikasi tampil dalam Mode Demo (masuk cepat tanpa email via Username).
 */
const ENABLE_EMAIL_AUTH = false;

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
  if (ENABLE_EMAIL_AUTH) return <EmailLoginForm />;
  return <DemoLoginForm />;
}

function DemoLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const username = String(fd.get("username") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");

    setError(null);
    if (password.length < 8) {
      const msg = "Password minimal 8 karakter.";
      setError(msg);
      notifyPopup({ tone: "error", title: "Periksa Password", message: msg });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/quick-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "login", username, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      setLoading(false);
      if (!res.ok || !data.ok) {
        const msg = data.error || "Username atau password belum cocok.";
        setError(msg);
        notifyPopup({ tone: "error", title: "Login Demo Gagal", message: msg });
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setLoading(false);
      const msg = "Koneksi bermasalah. Coba lagi.";
      setError(msg);
      notifyPopup({ tone: "error", title: "Gangguan Koneksi", message: msg });
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-2xl border border-primary/20 bg-primary-soft/65 px-4 py-3 text-center text-xs leading-relaxed">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-primary shadow-2xs">
          <span className="size-1.5 rounded-full bg-income" aria-hidden />
          <span>Mode Demo · Tanpa Email</span>
        </div>
        <p className="mt-1.5 text-muted">
          Masuk langsung memakai <b className="text-text">Username</b> &amp; <b className="text-text">Password</b> untuk mencoba seluruh fitur Kasfolio.
        </p>
      </div>

      {params.get("reset") === "ok" && <Alert tone="success">Password berhasil diganti. Silakan masuk.</Alert>}
      {error && <Alert>{error}</Alert>}

      <Field label="Username" hint="Huruf kecil & angka tanpa spasi (contoh: yudha atau desti)">
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-bold text-muted" aria-hidden>
            @
          </span>
          <input
            name="username"
            required
            minLength={3}
            maxLength={30}
            autoCapitalize="none"
            autoComplete="username"
            placeholder="contoh: yudha"
            className={inputClass + " pl-9"}
          />
        </div>
      </Field>

      <Field label="Password">
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted" aria-hidden>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </span>
          <input
            name="password"
            type={show ? "text" : "password"}
            required
            minLength={8}
            autoComplete="current-password"
            placeholder="Masukkan password kamu"
            className={inputClass + " pl-10 pr-20"}
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute inset-y-0 right-0 px-3.5 text-xs font-bold text-primary hover:underline"
          >
            {show ? "Sembunyi" : "Lihat"}
          </button>
        </div>
      </Field>

      <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
        <span className="flex items-center gap-2 font-semibold text-text">
          <span className="inline-flex size-4 items-center justify-center rounded-full bg-income text-[10px] font-extrabold text-white">✓</span>
          Akses cepat tanpa verifikasi email
        </span>
        <span className="rounded-md border border-primary/20 bg-primary-soft px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-primary">
          DEMO
        </span>
      </div>

      <Button type="submit" loading={loading} variant="success" className="w-full py-3.5">
        {loading ? "Memproses..." : "⚡ Masuk Demo Sekarang"}
      </Button>

      <p className="pt-1 text-center text-xs text-muted">
        Belum punya akun demo?{" "}
        <Link href="/daftar" className="font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
          Buat Akun Demo
        </Link>
      </p>
    </form>
  );
}

/** Disembunyikan sementara selama Mode Demo aktif (ENABLE_EMAIL_AUTH = false). */
function EmailLoginForm() {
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
      const msg = pesan(error);
      setError(msg);
      notifyPopup({ tone: "error", title: "Login Belum Berhasil", message: msg });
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
      <Field label="Email (Gmail / email aktif)">
        <input name="email" type="email" required autoComplete="email" placeholder="nama@gmail.com" className={inputClass} />
      </Field>
      <Field label="Password">
        <div className="relative">
          <input
            name="password"
            type={show ? "text" : "password"}
            required
            autoComplete="current-password"
            placeholder="Masukkan password kamu"
            className={inputClass + " pr-20"}
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute inset-y-0 right-0 px-3.5 text-xs font-bold text-primary hover:underline"
          >
            {show ? "Sembunyi" : "Lihat"}
          </button>
        </div>
      </Field>
      <Button type="submit" disabled={loading} className="w-full py-3.5">
        {loading ? "Memproses..." : "→ Masuk ke Dashboard"}
      </Button>
      <div className="text-right text-xs">
        <Link href="/lupa-password" className="font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
          Lupa password?
        </Link>
      </div>
    </form>
  );
}

export function RegisterForm() {
  if (ENABLE_EMAIL_AUTH) return <EmailRegisterForm />;
  return <DemoRegisterForm />;
}

function DemoRegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const username = String(fd.get("username") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    const password2 = String(fd.get("password2") ?? "");

    const fail = (msg: string) => {
      setError(msg);
      notifyPopup({ tone: "error", title: "Periksa Form Akun Demo", message: msg });
    };
    if (!name) return fail("Nama tampilan wajib diisi.");
    if (username.length < 3) return fail("Username minimal 3 karakter.");
    if (password.length < 8) return fail("Password minimal 8 karakter.");
    if (password !== password2) return fail("Konfirmasi password tidak sama.");

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/quick-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "register", name, username, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      setLoading(false);
      if (!res.ok || !data.ok) {
        return fail(data.error || "Gagal membuat akun demo.");
      }
      router.replace("/");
      router.refresh();
    } catch {
      setLoading(false);
      fail("Koneksi bermasalah. Coba lagi.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-2xl border border-primary/20 bg-primary-soft/65 px-4 py-3 text-center text-xs leading-relaxed">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-primary shadow-2xs">
          <span className="size-1.5 rounded-full bg-income" aria-hidden />
          <span>Mode Demo · Tanpa Email</span>
        </div>
        <p className="mt-1.5 text-muted">
          Buat akun percobaan instan cukup dengan nama, username, dan password — langsung masuk ke dashboard.
        </p>
      </div>

      {error && <Alert>{error}</Alert>}

      <Field label="Nama tampilan">
        <input
          name="name"
          required
          maxLength={80}
          autoComplete="name"
          placeholder="Contoh: Yudha atau Desti"
          className={inputClass}
        />
      </Field>

      <Field label="Username" hint="Huruf kecil & angka tanpa spasi (minimal 3 karakter)">
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-bold text-muted" aria-hidden>
            @
          </span>
          <input
            name="username"
            required
            minLength={3}
            maxLength={30}
            autoCapitalize="none"
            autoComplete="username"
            placeholder="contoh: desti"
            className={inputClass + " pl-9"}
          />
        </div>
      </Field>

      <Field label="Password" hint="Minimal 8 karakter">
        <div className="relative">
          <input
            name="password"
            type={show ? "text" : "password"}
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Minimal 8 karakter"
            className={inputClass + " pr-20"}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute inset-y-0 right-0 px-3.5 text-xs font-bold text-primary hover:underline"
          >
            {show ? "Sembunyi" : "Lihat"}
          </button>
        </div>
      </Field>

      <Field label="Ulangi password">
        <input
          name="password2"
          type={show ? "text" : "password"}
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="Ketik ulang password"
          className={inputClass}
        />
      </Field>

      <Button type="submit" loading={loading} variant="success" className="w-full py-3.5">
        {loading ? "Memproses..." : "⚡ Buat Akun Demo & Masuk"}
      </Button>

      <p className="text-center text-xs text-muted">
        Sudah punya akun demo?{" "}
        <Link href="/login" className="font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
          Masuk Demo
        </Link>
      </p>
    </form>
  );
}

/** Disembunyikan sementara selama Mode Demo aktif (ENABLE_EMAIL_AUTH = false). */
function EmailRegisterForm() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const fail = (msg: string) => {
      setError(msg);
      notifyPopup({ tone: "error", title: "Periksa Form Pendaftaran", message: msg });
    };
    if (!name) return fail("Nama wajib diisi.");
    if (password.length < 8) return fail("Password minimal 8 karakter.");
    if (password !== String(fd.get("password2") ?? "")) return fail("Konfirmasi password tidak sama.");
    if (!fd.get("agree")) return fail("Centang persetujuan syarat & ketentuan dulu.");
    setLoading(true);
    setError(null);
    const { error } = await authClient.signUp.email({ name, email, password, callbackURL: "/" });
    setLoading(false);
    if (error) return fail(pesan(error));
    setSentTo(email);
  }

  async function resendVerification() {
    if (!sentTo) return;
    setLoading(true);
    setError(null);
    const { error } = await authClient.sendVerificationEmail({ email: sentTo, callbackURL: "/" });
    setLoading(false);
    if (error) return setError(pesan(error));
    setResent(true);
  }

  if (sentTo) {
    return (
      <div className="space-y-4 text-center">
        <Alert tone="success">Email verifikasi sudah dikirim!</Alert>
        {error && <Alert>{error}</Alert>}
        {resent && <Alert tone="info">Link verifikasi baru telah dikirim ulang ke email kamu.</Alert>}
        <p className="text-sm leading-relaxed text-text">
          Kami mengirim link aktivasi ke <b className="font-bold">{sentTo}</b>.
        </p>
        <Button type="button" variant="secondary" disabled={loading} onClick={resendVerification} className="w-full">
          {loading ? "Mengirim ulang..." : "Kirim Ulang Email Verifikasi"}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <Field label="Nama">
        <input name="name" required maxLength={80} autoComplete="name" placeholder="Nama lengkap kamu" className={inputClass} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" required autoComplete="email" placeholder="nama@gmail.com" className={inputClass} />
      </Field>
      <Field label="Password" hint="Minimal 8 karakter">
        <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Minimal 8 karakter" className={inputClass} />
      </Field>
      <Field label="Ulangi password">
        <input name="password2" type="password" required minLength={8} autoComplete="new-password" placeholder="Ketik ulang password" className={inputClass} />
      </Field>
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="agree" className="mt-0.5 shrink-0" />
        <span>Saya setuju dengan syarat &amp; ketentuan serta kebijakan privasi Kasfolio.</span>
      </label>
      <Button type="submit" disabled={loading} className="w-full py-3.5">
        {loading ? "Memproses..." : "Daftar dengan Email"}
      </Button>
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
        <Link href="/login" className="text-primary max-md:min-h-[44px] max-md:inline-flex max-md:items-center">Kembali ke halaman masuk</Link>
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
        <Link href="/login" className="text-primary max-md:min-h-[44px] max-md:inline-flex max-md:items-center">Kembali</Link>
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
        <Link href="/lupa-password" className="text-primary max-md:min-h-[44px] max-md:inline-flex max-md:items-center">Minta link baru</Link>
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
