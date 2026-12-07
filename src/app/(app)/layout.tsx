import Link from "next/link";
import { BottomNav } from "@/components/bottom-nav";
import { requireUser } from "@/server/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="mx-auto min-h-dvh max-w-6xl bg-bg md:grid md:grid-cols-[232px_1fr] md:gap-8 md:px-6">
      <aside className="hidden md:block md:border-r md:border-line md:py-7 md:pr-6">
        <Link href="/" className="mb-7 flex items-center gap-2.5 px-3 text-xl font-extrabold tracking-tight text-text">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-8 rounded-lg shadow-xs" /> Kasfolio
        </Link>
        <div className="md:sticky md:top-7">
          <BottomNav />
          <div className="mt-8 border-t border-line px-3 pt-4 text-xs leading-relaxed text-muted">
            <div className="font-bold text-text">Kasfolio</div>
            <div className="mt-0.5">Developed by Yudha Maulana Wibisono</div>
          </div>
        </div>
      </aside>
      <main className="px-4 pb-28 pt-5 md:px-0 md:pb-12 md:pt-7">
        {children}
        <footer className="mt-10 border-t border-line pt-4 text-center text-xs text-muted md:hidden">
          Kasfolio · Developed by Yudha Maulana Wibisono
        </footer>
      </main>
      <div className="md:hidden">
        <BottomNav />
      </div>
    </div>
  );
}
