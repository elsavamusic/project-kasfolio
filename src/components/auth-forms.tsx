"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Alert, Button, Field, inputClass } from "./ui";
import { notifyPopup } from "./validation-popup";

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
  const [quickOpen, setQuickOpen] = useState(false);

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
    <>
      <form onSubmit={onSubmit} className="space-y-4">
        {params.get("reset") === "ok" && <Alert tone="success">Password berhasil diganti. Silakan masuk.</Alert>}
      {error && <Alert>{error}</Alert>}
      {unverified && (
        <button type="button" onClick={resend} className="text-sm text-primary underline">
          Kirim ulang email verifikasi
        </button>
      )}
      <Field label="Email (Gmail / email aktif)">
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted" aria-hidden>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="3" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          </span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="nama@gmail.com"
            className={inputClass + " pl-10"}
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
            autoComplete="current-password"
            placeholder="Masukkan password kamu"
            className={inputClass + " pl-10 pr-20"}
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute inset-y-0 right-3 text-xs font-bold text-primary hover:underline"
          >
            {show ? "Sembunyi" : "Lihat"}
          </button>
        </div>
      </Field>
      <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
        <span className="flex items-center gap-2 font-semibold text-text">
          <span className="inline-flex size-4 items-center justify-center rounded-full bg-income text-[10px] font-extrabold text-white">✓</span>
          Sesi keuangan terenkripsi
        </span>
        <span className="rounded-md bg-card px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-muted border border-line">
          PROTECTED
        </span>
      </div>
      <Button type="submit" disabled={loading} className="w-full py-3.5">
        {loading ? "Memproses..." : "→ Masuk ke Dashboard"}
      </Button>
      <div className="text-right text-xs">
        <Link href="/lupa-password" className="font-bold text-primary hover:underline">Lupa password?</Link>
      </div>
      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-line" /></div>
        <div className="relative flex justify-center text-xs"><span className="bg-card px-3 font-medium text-muted">Belum punya akun?</span></div>
      </div>
      <Link
        href="/daftar"
        className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-2xl border border-line border-b-[3px] border-b-[#CBD5E1] bg-gradient-to-b from-white to-surface px-4 py-3 text-sm font-bold text-text transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-[2px] active:border-b"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <path fill="#EA4335" d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
        </svg>
        <span>Daftar Akun dengan Gmail / Email →</span>
      </Link>
      <button
        type="button"
        onClick={() => setQuickOpen(true)}
        className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-income/30 border-b-[3px] border-b-[#047857] bg-gradient-to-b from-[#10B981] to-income px-4 py-3 text-sm font-bold text-white shadow-[0_5px_16px_rgba(5,150,105,0.24)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(5,150,105,0.34)] active:translate-y-[2px] active:border-b-0"
      >
        <span>⚡</span>
        <span>Masuk / Daftar Cepat Tanpa Email</span>
      </button>
        <p className="text-center text-[11px] leading-relaxed text-muted">
          Pakai <b>Username</b> untuk langsung coba pribadi / bersama pasangan tanpa verifikasi email.
        </p>
      </form>
      {quickOpen && <QuickUsernameModal defaultTab="login" onClose={() => setQuickOpen(false)} />}
    </>
  );
}

function QuickUsernameModal({ onClose, defaultTab = "login" }: { onClose: () => void; defaultTab?: "login" | "register" }) {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "register">(defaultTab);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const username = String(fd.get("username") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    const name = String(fd.get("name") ?? "").trim();

    setError(null);
    if (password.length < 8) {
      const msg = "Password minimal 8 karakter (mis. 12345678).";
      setError(msg);
      notifyPopup({ tone: "error", title: "Periksa Password", message: msg });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/quick-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: tab, username, password, name }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      setLoading(false);
      if (!res.ok || !data.ok) {
        const msg = data.error || "Gagal memproses akses cepat.";
        setError(msg);
        notifyPopup({ tone: "error", title: tab === "login" ? "Login Cepat Gagal" : "Daftar Cepat Gagal", message: msg });
        return;
      }
      onClose();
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[3px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Akses cepat tanpa email"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-line bg-card p-5 shadow-2xl animate-sheet-up sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3.5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-text">⚡ Akses Tanpa Email</h2>
            <p className="text-xs text-muted">Cukup pakai username &amp; password, langsung masuk</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex size-8 items-center justify-center rounded-full bg-surface text-xs font-bold text-muted hover:bg-line hover:text-text"
          >
            ✕
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-line bg-surface p-1.5">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={
              tab === "login"
                ? "rounded-xl bg-income py-2 text-xs font-bold text-white shadow-xs"
                : "rounded-xl py-2 text-xs font-bold text-muted hover:text-text"
            }
          >
            Masuk Username
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={
              tab === "register"
                ? "rounded-xl bg-income py-2 text-xs font-bold text-white shadow-xs"
                : "rounded-xl py-2 text-xs font-bold text-muted hover:text-text"
            }
          >
            Buat Akun Baru
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5">
          {error && <Alert>{error}</Alert>}
          {tab === "register" && (
            <Field label="Nama tampilan">
              <input name="name" required maxLength={80} placeholder="Contoh: Desti atau Yudha" className={inputClass} />
            </Field>
          )}
          <Field label="Username" hint="Huruf kecil & angka, tanpa spasi (mis. yudha atau desti)">
            <input
              name="username"
              required
              minLength={3}
              maxLength={30}
              autoCapitalize="none"
              autoComplete="username"
              placeholder="contoh: desti"
              className={inputClass}
            />
          </Field>
          <Field label="Password" hint="Minimal 8 karakter">
            <div className="relative">
              <input
                name="password"
                type={show ? "text" : "password"}
                required
                minLength={8}
                autoComplete={tab === "login" ? "current-password" : "new-password"}
                placeholder="Minimal 8 karakter"
                className={inputClass + " pr-16"}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute inset-y-0 right-3 text-xs font-bold text-primary"
              >
                {show ? "Sembunyi" : "Lihat"}
              </button>
            </div>
          </Field>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Memproses..." : tab === "login" ? "→ Masuk Sekarang" : "✓ Buat Akun & Langsung Masuk"}
          </Button>
        </form>
      </div>
    </div>
  );
}

export function RegisterForm() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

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
          Kami mengirim link aktivasi ke <b className="font-bold">{sentTo}</b>. Buka kotak masuk email kamu dan klik tombol verifikasi untuk langsung masuk ke Kasfolio.
        </p>
        <p className="text-xs text-muted">Belum masuk? Cek folder Spam/Promosi atau kirim ulang di bawah.</p>
        <div className="flex flex-col gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={loading} onClick={resendVerification} className="w-full">
            {loading ? "Mengirim ulang..." : "Kirim Ulang Email Verifikasi"}
          </Button>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-b from-[#1778FF] to-primary px-4 py-3 text-sm font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] transition hover:-translate-y-0.5"
          >
            Ke Halaman Masuk
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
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
        <div className="relative py-0.5">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-line" /></div>
          <div className="relative flex justify-center text-xs"><span className="bg-card px-3 font-medium text-muted">Atau langsung coba cepat</span></div>
        </div>
        <button
          type="button"
          onClick={() => setQuickOpen(true)}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-income/30 border-b-[3px] border-b-[#047857] bg-gradient-to-b from-[#10B981] to-income px-4 py-3 text-sm font-bold text-white shadow-[0_5px_16px_rgba(5,150,105,0.24)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(5,150,105,0.34)] active:translate-y-[2px] active:border-b-0"
        >
          <span>⚡</span>
          <span>Daftar / Masuk Cepat Tanpa Email</span>
        </button>
        <p className="text-center text-sm text-muted">
          Sudah punya akun? <Link href="/login" className="font-bold text-primary hover:underline">Masuk</Link>
        </p>
      </form>
      {quickOpen && <QuickUsernameModal defaultTab="register" onClose={() => setQuickOpen(false)} />}
    </>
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
