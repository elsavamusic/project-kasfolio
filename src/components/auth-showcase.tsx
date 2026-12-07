"use client";
import { useEffect, useState } from "react";
import { cx } from "./ui";

const SLIDES = [
  {
    tag: "Barometer & Arus Kas",
    title: "Kesehatan kas selalu terpantau",
    desc: "Pantau total saldo, pemasukan, pengeluaran, dan rasio simpan harian dalam satu layar interaktif.",
    rows: [
      { dot: "bg-income", left: "Surplus Bulan Ini", right: "+Rp12.330.000", tone: "text-income" },
      { dot: "bg-primary", left: "Barometer Kas", right: "Sangat Sehat · 68%", tone: "text-primary" },
    ],
  },
  {
    tag: "Pribadi & Usaha Terpisah",
    title: "Satu akun, banyak buku kas",
    desc: "Pisahkan pembukuan pribadi dan usaha UMKM lengkap dengan Laba Rugi, Setoran Modal, dan Prive.",
    rows: [
      { dot: "bg-primary", left: "Buku Pribadi · 3 Wallet", right: "Rp15.400.000", tone: "text-text" },
      { dot: "bg-[#7C3AED]", left: "Usaha · Laba Bersih", right: "+Rp4.320.000", tone: "text-income" },
    ],
  },
  {
    tag: "Impor Mutasi BCA (PDF)",
    title: "Baca e-Statement PDF 1 klik",
    desc: "Upload PDF mutasi BCA langsung di perangkatmu — otomatis cocokkan total ringkasan dan cek duplikat.",
    rows: [
      { dot: "bg-income", left: "Verifikasi Ringkasan BCA", right: "✓ 100% Cocok", tone: "text-income" },
      { dot: "bg-[#0EA5E9]", left: "QRIS & Transfer Bersih", right: "85 transaksi", tone: "text-text" },
    ],
  },
  {
    tag: "Integrasi Email & Rekap",
    title: "Aman dengan verifikasi email",
    desc: "Login terlindungi verifikasi Gmail/email aktif, kunci otomatis anti-brute-force, dan siap rekap bulanan.",
    rows: [
      { dot: "bg-primary", left: "Verifikasi & Reset Akun", right: "Otomatis via Email", tone: "text-primary" },
      { dot: "bg-[#F59E0B]", left: "Backup CSV & Sampah", right: "Pulihkan 30 hari", tone: "text-text" },
    ],
  },
];

export function AuthShowcasePanel() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % SLIDES.length), 4800);
    return () => clearInterval(t);
  }, []);

  const slide = SLIDES[idx];

  return (
    <div className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-[#F8FAFC] p-10 lg:flex">
      {/* Subtle architectural grid background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(to right, #E5EAF0 1px, transparent 1px), linear-gradient(to bottom, #E5EAF0 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />
      {/* Soft animated ambient blue glow */}
      <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-primary/8 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 size-80 rounded-full bg-income/8 blur-3xl" />

      {/* Floating subtle dots ala Elsava Picks */}
      <span className="pointer-events-none absolute left-[18%] top-[22%] size-2 rounded-full bg-primary/35 animate-pulse" />
      <span className="pointer-events-none absolute right-[20%] top-[30%] size-2.5 rounded-full bg-income/35 animate-pulse" />
      <span className="pointer-events-none absolute left-[24%] bottom-[24%] size-2 rounded-full bg-primary/30 animate-pulse" />
      <span className="pointer-events-none absolute right-[16%] bottom-[28%] size-2 rounded-full bg-slate-400/40 animate-pulse" />

      {/* Top brand mark */}
      <div className="relative z-10 flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="Kasfolio" className="size-10 rounded-xl shadow-[0_4px_14px_rgba(10,104,244,0.22)]" />
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-extrabold tracking-tight text-text">Kasfolio</span>
            <span className="rounded-full border border-primary/25 bg-primary-soft px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-primary">
              Demo
            </span>
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">FINANCE CONTROL CENTER</div>
        </div>
      </div>

      {/* Center interactive showcase card */}
      <div className="relative z-10 mx-auto w-full max-w-[380px]">
        <div
          key={idx}
          className="animate-page-in rounded-3xl border border-line bg-white/95 p-6 shadow-[0_16px_44px_rgba(15,23,42,0.06)] backdrop-blur-sm"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
            <span className="size-1.5 rounded-full bg-primary animate-pulse" />
            {slide.tag}
          </span>

          <h2 className="mt-4 text-2xl font-extrabold leading-snug tracking-tight text-text">
            {slide.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{slide.desc}</p>

          <div className="mt-5 space-y-2.5">
            {slide.rows.map((r) => (
              <div
                key={r.left}
                className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-xs"
              >
                <span className="flex items-center gap-2 font-semibold text-text">
                  <span className={cx("size-2 rounded-full", r.dot)} />
                  {r.left}
                </span>
                <span className={cx("font-bold num", r.tone)}>{r.right}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {SLIDES.map((s, i) => (
                <button
                  key={s.tag}
                  type="button"
                  onClick={() => setIdx(i)}
                  aria-label={`Tampilkan slide ${i + 1}`}
                  className={cx(
                    "h-1.5 rounded-full transition-all duration-300",
                    i === idx ? "w-6 bg-primary" : "w-1.5 bg-line hover:bg-muted/50",
                  )}
                />
              ))}
            </div>
            <span className="text-[11px] font-bold text-muted num">
              0{idx + 1} / 0{SLIDES.length}
            </span>
          </div>
          <p className="mt-2.5 text-[11px] text-muted/80">Contoh tampilan, bukan data asli.</p>
        </div>
      </div>

      {/* Bottom tagline */}
      <div className="relative z-10 flex items-center justify-between text-xs text-muted">
        <span>Semua kas, satu tempat.</span>
        <span className="font-semibold text-text/70">Mobile-First · PWA Ready</span>
      </div>
    </div>
  );
}

/** Kartu sapaan dinamis sesuai jam lokal (Pagi / Siang / Sore / Malam) ala Elsava Picks. */
export function TimeGreetingCard() {
  const [greeting, setGreeting] = useState({ icon: "☀️", label: "Selamat datang", sub: "Semua wallet & pembukuan usaha siap dipantau real-time." });

  useEffect(() => {
    const h = new Date().getHours();
    const next =
      h >= 4 && h < 11
        ? { icon: "🌤️", label: "Selamat pagi", sub: "Awali hari dengan catatan kas yang rapi dan terkendali." }
        : h >= 11 && h < 15
          ? { icon: "☀️", label: "Selamat siang", sub: "Pantau arus kas harian & mutasi usaha langsung dari satu layar." }
          : h >= 15 && h < 18
            ? { icon: "🌇", label: "Selamat sore", sub: "Sedikit lagi tuntas — cek pengeluaran & ringkasan saldo hari ini." }
            : { icon: "🌙", label: "Selamat malam", sub: "Reviu arus kas hari ini dengan tenang sebelum istirahat." };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGreeting(next);
  }, []);

  return (
    <div className="mb-5 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-2 text-sm font-extrabold text-text">
        <span>{greeting.icon}</span>
        <span>{greeting.label}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted">{greeting.sub}</p>
    </div>
  );
}

/** Mini showcase animasi hidup khusus layar HP (< lg) di halaman Masuk & Daftar. */
export function MobileAuthShowcase() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % SLIDES.length), 4200);
    return () => clearInterval(t);
  }, []);

  const slide = SLIDES[idx];

  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary-soft/80 via-white to-[#ECFDF5]/60 p-3.5 shadow-[0_6px_20px_rgba(10,104,244,0.08)] lg:hidden">
      <div key={idx} className="animate-page-in space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-primary shadow-xs">
            <span className="size-1.5 rounded-full bg-primary animate-pulse" />
            {slide.tag}
          </span>
          <div className="flex items-center gap-1">
            {SLIDES.map((s, i) => (
              <button
                key={s.tag}
                type="button"
                onClick={() => setIdx(i)}
                aria-label={`Slide ${i + 1}`}
                className={cx(
                  "h-1.5 rounded-full transition-all duration-300",
                  i === idx ? "w-5 bg-primary" : "w-1.5 bg-primary/25",
                )}
              />
            ))}
          </div>
        </div>
        <div className="text-sm font-extrabold text-text">{slide.title}</div>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-line/80 bg-white/90 px-3 py-2 text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-text">
            <span className={cx("size-2 rounded-full", slide.rows[0].dot)} />
            {slide.rows[0].left}
          </span>
          <span className={cx("font-bold num", slide.rows[0].tone)}>{slide.rows[0].right}</span>
        </div>
      </div>
    </div>
  );
}
