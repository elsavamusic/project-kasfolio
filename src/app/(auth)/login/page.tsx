import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";

export const metadata = { title: "Masuk" };

export default function Page() {
  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-line bg-surface p-1.5">
        <span className="rounded-xl bg-primary py-2 text-center text-sm font-bold text-white shadow-xs">Masuk Demo</span>
        <Link href="/daftar" className="rounded-xl py-2 text-center text-sm font-bold text-muted transition hover:text-text max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
          Buat Akun Demo
        </Link>
      </div>
      <h1 className="sr-only">Masuk</h1>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
