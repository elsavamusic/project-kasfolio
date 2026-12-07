import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // Sudah login → langsung ke dashboard.
  if (await getSessionUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-8 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" className="mx-auto mb-3 size-16" />
        <div className="text-2xl font-bold">Kasfolio</div>
        <div className="text-sm text-muted">Semua kas, satu tempat</div>
      </div>
      {children}
      <footer className="mt-10 border-t border-line pt-4 text-center text-xs text-muted">
        <div className="font-medium text-text/80">Kasfolio</div>
        <div className="mt-0.5">Developed by Yudha Maulana Wibisono</div>
      </footer>
    </main>
  );
}
