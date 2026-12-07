import Link from "next/link";
import { SignOutButton } from "@/components/sign-out";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Menu" };

const items = [
  { href: "/usaha", label: "Usaha", desc: "Buku usaha terpisah, laba rugi, modal dan prive" },
  { href: "/hutang", label: "Hutang piutang", desc: "Siapa berhutang ke kamu, kamu berhutang ke siapa" },
  { href: "/wallet", label: "Wallet", desc: "Rekening, cash, e-wallet" },
  { href: "/kategori", label: "Kategori", desc: "Kategori, subkategori, aturan otomatis" },
  { href: "/impor", label: "Impor CSV", desc: "Masukkan banyak transaksi sekaligus" },
  { href: "/sampah", label: "Sampah", desc: "Pulihkan transaksi yang terhapus" },
  { href: "/log", label: "Log aktivitas", desc: "Riwayat semua perubahan data" },
  { href: "/pengaturan", label: "Pengaturan", desc: "Profil dan zona waktu" },
];

export default function MenuPage() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Menu" />
      <ul className="mb-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="block px-4 py-3 hover:bg-line/40">
              <div className="font-medium">{i.label}</div>
              <div className="text-xs text-muted">{i.desc}</div>
            </Link>
          </li>
        ))}
      </ul>
      <SignOutButton />
    </div>
  );
}
