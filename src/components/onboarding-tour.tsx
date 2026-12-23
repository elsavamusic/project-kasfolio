"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { VerifiedBadge } from "./icons";
import { Button, cx } from "./ui";

const STORAGE_KEY = "kasfolio:onboarding:v1";
const PROGRESS_KEY = "kasfolio:onboarding:steps:v1";

type PracticeMission = {
  id: string;
  icon: string;
  title: string;
  instruction: string;
  href: string;
  cta: string;
  match: (path: string) => boolean;
};

const MISSIONS: PracticeMission[] = [
  {
    id: "dashboard",
    icon: "⌂",
    title: "Cek Beranda & Barometer Kas",
    instruction: "Lihat Total Saldo, Barometer Kesehatan Kas bergerak, dan coba ketuk grafik 6 bulan.",
    href: "/",
    cta: "Ke Beranda",
    match: (p) => p === "/",
  },
  {
    id: "wallet",
    icon: "▣",
    title: "Buka Menu Wallet",
    instruction: "Kenali tempat uangmu (BCA, Cash, GoPay). Saldo selalu dihitung otomatis dari transaksi.",
    href: "/wallet",
    cta: "Buka Wallet →",
    match: (p) => p.startsWith("/wallet"),
  },
  {
    id: "tx",
    icon: "+",
    title: "Coba Form Catat Transaksi",
    instruction: "Lihat tombol cepat nominal (+10rb s/d +500rb) dan tab Keluar / Masuk / Transfer.",
    href: "/transaksi/baru?jenis=expense",
    cta: "Buka Form Catat →",
    match: (p) => p.startsWith("/transaksi"),
  },
  {
    id: "impor",
    icon: "🏦",
    title: "Kenali Impor Mutasi BCA (PDF)",
    instruction: "Upload PDF e-Statement BCA langsung di browser atau impor bulk CSV.",
    href: "/impor",
    cta: "Buka Impor BCA →",
    match: (p) => p.startsWith("/impor"),
  },
  {
    id: "profile",
    icon: "⚙",
    title: "Cek Profil & Ganti Password",
    instruction: "Ubah nama tampilan, zona waktu, ganti password, atau unduh Backup CSV.",
    href: "/pengaturan",
    cta: "Buka Pengaturan →",
    match: (p) => p.startsWith("/pengaturan"),
  },
];

export function OnboardingTour({ userName }: { userName?: string }) {
  const pathname = usePathname();
  const displayName = userName?.trim() || "Sahabat Kasfolio";
  const [mode, setMode] = useState<"hidden" | "welcome" | "practice" | "celebrate">("hidden");
  const [minimized, setMinimized] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);

  useEffect(() => {
    try {
      const status = localStorage.getItem(STORAGE_KEY);
      const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "[]");
      if (Array.isArray(saved)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCompleted(saved);
      }
      if (!status) {
        setMode("welcome");
      } else if (status === "in_progress") {
        setMode("practice");
      }
    } catch {}

    const onReplay = () => {
      setCompleted([]);
      setMinimized(false);
      setMode("welcome");
    };
    window.addEventListener("kasfolio:open-tour", onReplay);
    return () => window.removeEventListener("kasfolio:open-tour", onReplay);
  }, []);

  // Otomatis tandai misi selesai saat user mengunjungi & mempraktekkan menu terkait!
  useEffect(() => {
    if (mode !== "practice") return;
    const matched = MISSIONS.find((m) => m.match(pathname));
    if (!matched) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCompleted((prev) => {
      if (prev.includes(matched.id)) return prev;
      const next = [...prev, matched.id];
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {}
      if (next.length >= MISSIONS.length) {
        setTimeout(() => setMode("celebrate"), 450);
      }
      return next;
    });
  }, [mode, pathname]);

  function startPractice() {
    const initialDone = MISSIONS.filter((m) => m.match(pathname)).map((m) => m.id);
    setCompleted(initialDone);
    setMinimized(false);
    try {
      localStorage.setItem(STORAGE_KEY, "in_progress");
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(initialDone));
    } catch {}
    setMode("practice");
  }

  function finish(status: "completed" | "skipped") {
    try {
      localStorage.setItem(STORAGE_KEY, status);
      localStorage.removeItem(PROGRESS_KEY);
    } catch {}
    setMode("hidden");
  }

  if (mode === "hidden") return null;

  // 1. Popup Selamat Datang (selalu di tengah layar agar nyaman di HP & Web)
  if (mode === "welcome") {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[3px] animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-label="Panduan praktek Kasfolio"
      >
        <div className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-card p-6 shadow-2xl animate-sheet-up">
          <div className="mb-4 flex items-center justify-between">
            <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
              Panduan Interaktif · 1 Menit
            </span>
            <button
              type="button"
              onClick={() => finish("skipped")}
              className="rounded-full px-3 py-1 text-xs font-bold text-muted transition hover:bg-surface hover:text-expense max-md:min-h-[44px]"
            >
              Lewati tutorial ✕
            </button>
          </div>

          <div className="space-y-3">
            <div className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-2xl">
              ✨
            </div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A]">
              Selamat datang,{" "}
              <span className="inline-flex items-center gap-1 text-primary">
                {displayName}
                <VerifiedBadge size={18} />
              </span>
              !
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Yuk kenalan dengan <b>Kasfolio</b> sambil praktek langsung di 5 menu inti — otomatis tercentang saat kamu klik menunya. Setelah selesai atau dilewati, panduan ini <b>tidak akan muncul lagi</b>.
            </p>
            <ul className="space-y-1.5 rounded-2xl border border-line bg-surface p-3.5 text-xs font-medium text-text">
              {MISSIONS.map((m, i) => (
                <li key={m.id} className="flex items-center gap-2.5">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-extrabold text-primary">
                    {i + 1}
                  </span>
                  <span>{m.title}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => finish("skipped")}>
              Lewati Tutorial
            </Button>
            <Button type="button" variant="primary" className="flex-1" onClick={startPractice}>
              Mulai Praktek →
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Popup Selesai Praktek (tengah layar)
  if (mode === "celebrate") {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[3px] animate-fade-in"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-md rounded-3xl border border-line bg-card p-6 text-center shadow-2xl animate-sheet-up">
          <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-full bg-[#ECFDF5] text-3xl text-income">
            ✓
          </div>
          <h2 className="text-xl font-extrabold text-[#0F172A]">Mantap, {displayName}! Tutorial Selesai</h2>
          <p className="mt-2 text-sm text-muted">
            Kamu sudah mencoba semua menu utama Kasfolio. Panduan ini tidak akan muncul lagi (bisa diputar ulang kapan saja di menu <b>Pengaturan</b>).
          </p>
          <Button type="button" variant="primary" className="mt-6 w-full" onClick={() => finish("completed")}>
            Mulai Gunakan Kasfolio
          </Button>
        </div>
      </div>
    );
  }

  // 3. Mode Praktek Interaktif — Floating Coach Card (tidak menghalangi user mengklik halaman!)
  const nextMission = MISSIONS.find((m) => !completed.includes(m.id)) ?? MISSIONS[MISSIONS.length - 1];
  const pct = Math.round((completed.length / MISSIONS.length) * 100);

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed right-4 top-[68px] z-40 flex items-center gap-2 rounded-full border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-3.5 py-2 text-xs font-bold text-white shadow-[0_6px_20px_rgba(10,104,244,0.34)] transition hover:-translate-y-0.5 active:translate-y-[1px] md:bottom-6 md:top-auto max-md:min-h-[44px]"
      >
        <span>✨ Panduan</span>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">
          {completed.length}/{MISSIONS.length}
        </span>
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={() => setMinimized(true)}
    >
      <aside
        aria-label="Panduan praktek interaktif"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl border border-primary/25 bg-card p-5 shadow-[0_20px_50px_rgba(15,23,42,0.22)] animate-sheet-up"
      >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-white">
            {completed.length}/{MISSIONS.length}
          </span>
          <span className="text-xs font-extrabold text-primary">Praktek Interaktif</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="rounded-lg px-2 py-1 text-[11px] font-bold text-muted hover:bg-surface hover:text-text max-md:min-h-[44px]"
          >
            Perkecil
          </button>
          <button
            type="button"
            onClick={() => finish("skipped")}
            className="rounded-lg px-2 py-1 text-[11px] font-bold text-muted hover:bg-[#FEF2F2] hover:text-expense max-md:min-h-[44px]"
          >
            Lewati
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>

      {/* Misi aktif berikutnya */}
      <div className="rounded-2xl bg-surface p-3">
        <div className="flex items-start gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-base font-bold text-primary">
            {nextMission.icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-text">{nextMission.title}</div>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{nextMission.instruction}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Link
            href={nextMission.href}
            onClick={() => setMinimized(true)}
            className="inline-flex flex-1 items-center justify-center rounded-xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:-translate-y-0.5 active:translate-y-[1px] max-md:min-h-[44px]"
          >
            {nextMission.cta}
          </Link>
          <button
            type="button"
            onClick={() => {
              const next = [...new Set([...completed, nextMission.id])];
              setCompleted(next);
              try {
                localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
              } catch {}
              if (next.length >= MISSIONS.length) setMode("celebrate");
            }}
            className="rounded-xl border border-line bg-card px-3 py-2 text-xs font-bold text-muted transition hover:border-income/40 hover:text-income max-md:min-h-[44px]"
          >
            Sudah ✓
          </button>
        </div>
      </div>

      {/* Daftar centang ringkas */}
      <div className="mt-3 flex items-center justify-between gap-1.5 px-0.5">
        {MISSIONS.map((m) => {
          const isDone = completed.includes(m.id);
          return (
            <Link
              key={m.id}
              href={m.href}
              onClick={() => setMinimized(true)}
              title={m.title}
              className={cx(
                "flex h-7 flex-1 items-center justify-center rounded-lg text-[11px] font-bold transition max-md:min-h-[44px]",
                isDone ? "bg-[#ECFDF5] text-income" : m.id === nextMission.id ? "bg-primary-soft text-primary" : "bg-surface text-muted",
              )}
            >
              {isDone ? "✓" : m.icon}
            </Link>
          );
        })}
      </div>
    </aside>
    </div>
  );
}

/** Tombol di Pengaturan untuk memutar ulang tutorial praktek kapan saja. */
export function ReplayOnboardingButton() {
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={() => {
        try {
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(PROGRESS_KEY);
        } catch {}
        window.dispatchEvent(new Event("kasfolio:open-tour"));
      }}
    >
      Putar Ulang Panduan
    </Button>
  );
}
