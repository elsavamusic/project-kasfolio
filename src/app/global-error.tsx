"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="id">
      <body className="flex min-h-dvh items-center justify-center bg-slate-100 p-4 font-sans text-slate-900">
        <main className="max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <h1 className="text-lg font-bold">Kasfolio sedang mengalami gangguan</h1>
          <p className="text-sm text-slate-600">Data keuangan kamu tetap aman. Coba muat ulang halaman beberapa saat lagi.</p>
          <button
            type="button"
            onClick={reset}
            className="rounded-xl bg-blue-600 px-4 py-2.5 font-semibold text-white max-md:min-h-[44px]"
          >
            Muat ulang
          </button>
        </main>
      </body>
    </html>
  );
}
