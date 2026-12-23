import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-3 px-4 text-center">
      <div className="text-5xl font-bold text-muted">404</div>
      <p>Halaman atau data tidak ditemukan.</p>
      <Link href="/" className="text-primary max-md:min-h-[44px] max-md:inline-flex max-md:items-center">Kembali ke beranda</Link>
    </main>
  );
}
