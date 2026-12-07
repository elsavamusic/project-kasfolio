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
      className="rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-muted transition hover:border-primary/30 hover:text-text"
      aria-label={hidden ? "Tampilkan angka" : "Sembunyikan angka"}
    >
      {hidden ? "👁 Tampilkan" : "🙈 Sembunyikan"}
    </button>
  );
}
