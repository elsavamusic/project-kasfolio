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
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md md:static md:border-0 md:bg-transparent md:shadow-none">
      <ul className="mx-auto flex max-w-xl items-end justify-around px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 md:max-w-none md:flex-col md:items-stretch md:gap-1.5 md:p-0">
        {items.map((it) => {
          const isAct = active(it.href);
          return (
            <li key={it.href} className="md:w-full">
              <Link
                href={it.href}
                className={cx(
                  "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition md:flex-row md:gap-3 md:px-3.5 md:py-2.5 md:text-sm",
                  it.main
                    ? "text-primary md:bg-primary md:text-white md:shadow-[0_2px_8px_rgba(10,104,244,0.22)] md:hover:bg-primary-dark"
                    : isAct
                      ? "text-primary md:bg-primary-soft md:font-bold"
                      : "text-muted hover:text-text md:hover:bg-surface",
                )}
              >
                <span
                  className={cx(
                    "flex items-center justify-center text-xl leading-none",
                    it.main && "size-12 -mt-6 rounded-full bg-primary text-2xl text-white shadow-[0_6px_16px_rgba(10,104,244,0.35)] md:mt-0 md:size-6 md:bg-transparent md:text-lg md:shadow-none",
                  )}
                  aria-hidden
                >
                  {it.icon}
                </span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
