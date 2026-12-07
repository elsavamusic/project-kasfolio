import { Suspense } from "react";
import Link from "next/link";
import { BottomNav } from "@/components/bottom-nav";
import { OnboardingTour } from "@/components/onboarding-tour";
import { requireUser } from "@/server/auth";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "K";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const initials = initialsOf(user.name || user.email);
  const firstName = (user.name || user.email).split(" ")[0];
  const displayHandle = user.email.endsWith("@local.kasfolio")
    ? `@${user.email.replace("@local.kasfolio", "")}`
    : user.email;

  return (
    <div className="mx-auto min-h-dvh max-w-6xl bg-bg md:grid md:grid-cols-[248px_1fr] md:gap-8 md:px-6">
      {/* Mobile Sticky Top Header Bar dengan identitas akun login */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-white/95 px-4 py-3 backdrop-blur-md md:hidden">
        <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-text">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-7 rounded-lg shadow-xs" />
          <span>Kasfolio</span>
        </Link>
        <Link
          href="/pengaturan"
          className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1.5 pr-3 transition hover:border-primary/40 hover:bg-primary-soft active:scale-95"
        >
          <span className="relative flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-[#1778FF] to-primary text-[11px] font-extrabold text-white">
            {initials}
            <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white bg-income" />
          </span>
          <span className="max-w-[110px] truncate text-xs font-bold text-text">{firstName}</span>
        </Link>
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden md:block md:border-r md:border-line md:py-7 md:pr-6">
        <Link href="/" className="mb-5 flex items-center gap-2.5 px-2 text-xl font-extrabold tracking-tight text-text">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-8 rounded-lg shadow-xs" /> Kasfolio
        </Link>

        {/* Kartu Identitas User Login */}
        <Link
          href="/pengaturan"
          className="mb-6 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-primary-soft/50"
        >
          <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1778FF] to-primary text-xs font-extrabold text-white shadow-xs">
            {initials}
            <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-white bg-income" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-text">{user.name}</div>
            <div className="truncate text-[11px] text-muted">{displayHandle}</div>
          </div>
        </Link>

        <div className="md:sticky md:top-7">
          <Suspense fallback={null}>
            <BottomNav />
          </Suspense>
          <div className="mt-8 border-t border-line px-2 pt-4 text-xs leading-relaxed text-muted">
            <div className="font-bold text-text">Kasfolio</div>
            <div className="mt-0.5">Developed by Yudha Maulana Wibisono</div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 animate-page-in px-4 pb-28 pt-5 md:px-0 md:pb-12 md:pt-7">
        {children}
        <footer className="mt-10 border-t border-line pt-4 text-center text-xs text-muted md:hidden">
          Kasfolio · Developed by Yudha Maulana Wibisono
        </footer>
      </main>
      <div className="md:hidden">
        <Suspense fallback={null}>
          <BottomNav />
        </Suspense>
      </div>
      <OnboardingTour />
    </div>
  );
}
