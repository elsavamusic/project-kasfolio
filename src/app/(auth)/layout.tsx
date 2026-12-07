import { redirect } from "next/navigation";
import { AuthShowcasePanel, MobileAuthShowcase, TimeGreetingCard } from "@/components/auth-showcase";
import { getSessionUser } from "@/server/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // Sudah login → langsung ke dashboard.
  if (await getSessionUser()) redirect("/");
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-2">
      <AuthShowcasePanel />

      <main className="animate-page-in flex flex-col justify-between px-5 py-8 sm:px-8 lg:px-14">
        <div className="mx-auto my-auto w-full max-w-[400px]">
          {/* Brand header */}
          <div className="mb-5 flex items-center justify-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon.svg"
              alt="Kasfolio"
              className="fab-glow size-12 rounded-2xl"
            />
            <div className="text-left">
              <div className="flex items-center gap-2">
                <span className="text-2xl font-extrabold leading-tight tracking-tight text-text">Kasfolio</span>
                <span className="rounded-full border border-primary/25 bg-primary-soft px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-primary">
                  Demo
                </span>
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted">
                PERSONAL &amp; BUSINESS FINANCE
              </div>
            </div>
          </div>

          <MobileAuthShowcase />
          <TimeGreetingCard />

          <div className="rounded-3xl border border-line bg-card p-6 shadow-[0_10px_34px_rgba(15,23,42,0.05)]">
            {children}
          </div>

          <footer className="mt-7 text-center text-xs leading-relaxed text-muted">
            <div>Designed &amp; developed by</div>
            <div className="dev-glow-text mt-0.5 text-sm font-extrabold tracking-tight">
              Yudha Maulana Wibisono
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
