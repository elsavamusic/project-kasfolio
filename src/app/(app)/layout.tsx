import Link from "next/link";
import { BottomNav } from "@/components/bottom-nav";
import { requireUser } from "@/server/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="mx-auto min-h-dvh max-w-5xl md:grid md:grid-cols-[200px_1fr] md:gap-6 md:px-4">
      <aside className="hidden md:block md:py-6">
        <Link href="/" className="mb-6 flex items-center gap-2 px-3 text-lg font-bold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-8" /> Kasfolio
        </Link>
        <div className="md:sticky md:top-6">
          <BottomNav />
          <div className="mt-8 border-t border-line px-3 pt-3 text-[11px] leading-relaxed text-muted">
            <div className="font-semibold text-text/80">Kasfolio</div>
            <div>Developed by Yudha Maulana Wibisono</div>
          </div>
        </div>
      </aside>
      <main className="px-4 pb-28 pt-5 md:px-0 md:pb-10 md:pt-6">
        {children}
        <footer className="mt-8 border-t border-line pt-3 text-center text-[11px] text-muted md:hidden">
          Kasfolio · Developed by Yudha Maulana Wibisono
        </footer>
      </main>
      <div className="md:hidden">
        <BottomNav />
      </div>
    </div>
  );
}
