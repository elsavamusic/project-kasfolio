"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function AppErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[kasfolio] error boundary:", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-4xl" aria-hidden>⚠️</div>
      <h1 className="text-lg font-bold">Terjadi gangguan sementara</h1>
      <p className="text-sm text-muted">
        Koneksi ke server atau database sedang tidak stabil. Data kamu tetap aman — coba muat ulang halaman.
      </p>
      <div className="flex gap-2">
        <Button type="button" onClick={reset}>Coba lagi</Button>
        <Link href="/" className="rounded-xl border border-line bg-card px-4 py-2.5 font-semibold hover:bg-line/50 max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
          Beranda
        </Link>
      </div>
    </main>
  );
}
