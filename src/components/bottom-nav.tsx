"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

const items = [
  { href: "/", label: "Beranda", icon: "⌂" },
  { href: "/transaksi", label: "Transaksi", icon: "≡" },
  { href: "/transaksi/baru", label: "Tambah", icon: "+", main: true },
  { href: "/wallet", label: "Wallet", icon: "▣" },
  { href: "/menu", label: "Menu", icon: "☰" },
];

export function BottomNav() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || (href !== "/transaksi" && path.startsWith(href + "/")) || (href === "/transaksi" && path.startsWith("/transaksi") && path !== "/transaksi/baru"));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 backdrop-blur md:static md:border-0 md:bg-transparent">
      <ul className="mx-auto flex max-w-xl items-end justify-around px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 md:max-w-none md:flex-col md:items-stretch md:gap-1 md:p-0">
        {items.map((it) => (
          <li key={it.href} className="md:w-full">
            <Link
              href={it.href}
              className={cx(
                "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] md:flex-row md:gap-3 md:px-3 md:py-2 md:text-sm",
                it.main ? "text-primary" : active(it.href) ? "font-semibold text-primary" : "text-muted",
              )}
            >
              <span
                className={cx(
                  "flex items-center justify-center text-xl leading-none",
                  it.main && "size-11 -mt-5 rounded-full bg-primary text-2xl text-white shadow-lg md:mt-0 md:size-7 md:text-lg",
                )}
                aria-hidden
              >
                {it.icon}
              </span>
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
