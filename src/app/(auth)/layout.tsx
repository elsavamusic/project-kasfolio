import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // Sudah login → langsung ke dashboard.
  if (await getSessionUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center bg-bg px-5 py-10">
      <div className="rounded-3xl border border-line bg-card p-7 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
        <div className="mb-7 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="mx-auto mb-3.5 size-14 rounded-2xl shadow-[0_4px_14px_rgba(10,104,244,0.22)]" />
          <div className="text-2xl font-extrabold tracking-tight text-text">Kasfolio</div>
          <div className="mt-1 text-sm text-muted">Semua kas, satu tempat</div>
        </div>
        {children}
      </div>
      <footer className="mt-7 text-center text-xs text-muted">
        <span className="font-semibold text-text/80">Kasfolio</span> · Developed by Yudha Maulana Wibisono
      </footer>
    </main>
  );
}
