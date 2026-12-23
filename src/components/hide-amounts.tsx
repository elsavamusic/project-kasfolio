"use client";
import { createContext, useContext, useEffect, useState } from "react";

const Ctx = createContext<{ hidden: boolean; toggle: () => void }>({ hidden: false, toggle: () => {} });

/** Tombol mata untuk menyembunyikan angka di tempat umum (Blueprint C.3). */
export function HideAmounts({ children }: { children: React.ReactNode }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHidden(localStorage.getItem("kasfolio:hide") === "1");
    } catch {}
  }, []);
  const toggle = () => {
    setHidden((h) => {
      try {
        localStorage.setItem("kasfolio:hide", h ? "0" : "1");
      } catch {}
      return !h;
    });
  };
  return (
    <Ctx.Provider value={{ hidden, toggle }}>
      <div className={hidden ? "[&_[data-amount]]:blur-sm [&_[data-amount]]:select-none" : ""}>{children}</div>
    </Ctx.Provider>
  );
}

export function HideToggle() {
  const { hidden, toggle } = useContext(Ctx);
  return (
    <button
      onClick={toggle}
      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-muted transition hover:border-primary/35 hover:bg-primary-soft hover:text-primary active:scale-95 max-md:min-h-[44px]"
      aria-label={hidden ? "Tampilkan angka" : "Sembunyikan angka"}
    >
      {hidden ? (
        <>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span>Tampilkan</span>
        </>
      ) : (
        <>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
            <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
            <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
            <line x1="2" x2="22" y1="2" y2="22" />
          </svg>
          <span>Sembunyikan</span>
        </>
      )}
    </button>
  );
}
