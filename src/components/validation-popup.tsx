"use client";
import { useEffect, useRef, useState } from "react";
import { Button, cx } from "./ui";

export type PopupTone = "error" | "warn" | "success" | "info";

export type PopupPayload = {
  title?: string;
  message: string;
  tone?: PopupTone;
  focusEl?: HTMLElement | null;
};

/** Panggil dari komponen client mana pun untuk menampilkan popup 3D modern seragam. */
export function notifyPopup(payload: PopupPayload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<PopupPayload>("kasfolio:popup", { detail: payload }));
}

type FormField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function isFormField(el: EventTarget | null): el is FormField {
  return el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
}

function fieldLabelFor(el: FormField): string {
  const aria = el.getAttribute("aria-label");
  if (aria) return aria;
  const lbl = el.closest("label");
  const span = lbl?.querySelector("span")?.textContent?.trim();
  if (span) return span;
  if ("placeholder" in el && el.placeholder) return el.placeholder;
  return el.name || "isian ini";
}

export function friendlyInvalidMessage(el: FormField): string {
  const label = fieldLabelFor(el);
  const v = el.validity;
  if (v.valueMissing) {
    if (el instanceof HTMLInputElement && el.type === "checkbox") {
      return "Centang kotak persetujuan terlebih dahulu sebelum melanjutkan.";
    }
    if (el instanceof HTMLSelectElement || el.dataset.picker !== undefined) {
      return `Silakan pilih ${label.toLowerCase()} terlebih dahulu.`;
    }
    return `Kolom "${label}" wajib diisi terlebih dahulu.`;
  }
  if (v.typeMismatch) {
    if (el instanceof HTMLInputElement && el.type === "email") {
      return `Format "${label}" belum valid. Gunakan alamat email lengkap seperti nama@gmail.com.`;
    }
    return `Format isian "${label}" belum sesuai.`;
  }
  if (v.tooShort && "minLength" in el && el.minLength > 0) {
    return `"${label}" minimal ${el.minLength} karakter.`;
  }
  if (v.tooLong && "maxLength" in el && el.maxLength > 0) {
    return `"${label}" maksimal ${el.maxLength} karakter.`;
  }
  if (v.patternMismatch || v.rangeUnderflow || v.rangeOverflow) {
    return `Nilai pada "${label}" tidak valid. Silakan periksa kembali.`;
  }
  return el.validationMessage || `Periksa kembali kolom "${label}".`;
}

const TONE_STYLE: Record<
  PopupTone,
  { badgeBg: string; badgeBorder: string; icon: string; defaultTitle: string; btnVariant: "primary" | "danger" }
> = {
  error: {
    badgeBg: "from-[#FF5C77] to-[#E11D48]",
    badgeBorder: "border-[#9F1239]",
    icon: "!",
    defaultTitle: "Ada Isian yang Perlu Dicek",
    btnVariant: "danger",
  },
  warn: {
    badgeBg: "from-[#FBBF24] to-[#D97706]",
    badgeBorder: "border-[#92400E]",
    icon: "⚠",
    defaultTitle: "Perhatian",
    btnVariant: "primary",
  },
  success: {
    badgeBg: "from-[#34D399] to-[#059669]",
    badgeBorder: "border-[#065F46]",
    icon: "✓",
    defaultTitle: "Berhasil!",
    btnVariant: "primary",
  },
  info: {
    badgeBg: "from-[#38BDF8] to-[#0A68F4]",
    badgeBorder: "border-[#074BB3]",
    icon: "i",
    defaultTitle: "Informasi",
    btnVariant: "primary",
  },
};

/**
 * Host popup validasi 3D global:
 * 1. Menggantikan tooltip bawaan browser saat user salah input / lupa mengisi field wajib.
 * 2. Menangani event `kasfolio:popup` dari error validasi server & form mana pun.
 */
export function ValidationPopupHost() {
  const [popup, setPopup] = useState<PopupPayload | null>(null);
  const lastInvalidAt = useRef(0);

  useEffect(() => {
    const onInvalid = (e: Event) => {
      const target = e.target;
      if (!isFormField(target)) return;
      e.preventDefault();
      // Form dengan banyak field kosong memicu beberapa event invalid sekaligus — tampilkan yang pertama saja.
      const now = Date.now();
      if (now - lastInvalidAt.current < 120) return;
      lastInvalidAt.current = now;
      setPopup({
        tone: "error",
        title: "Lengkapi Isian Dulu Yuk",
        message: friendlyInvalidMessage(target),
        focusEl: target,
      });
    };

    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<PopupPayload>).detail;
      if (!detail?.message) return;
      setPopup(detail);
    };

    document.addEventListener("invalid", onInvalid, true);
    window.addEventListener("kasfolio:popup", onCustom);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      window.removeEventListener("kasfolio:popup", onCustom);
    };
  }, []);

  useEffect(() => {
    if (!popup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAndFocus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popup]);

  function closeAndFocus() {
    const el = popup?.focusEl;
    setPopup(null);
    if (el && typeof el.focus === "function") {
      setTimeout(() => {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }, 60);
    }
  }

  if (!popup) return null;
  const tone = popup.tone ?? "error";
  const st = TONE_STYLE[tone];

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[3px] animate-fade-in sm:items-center sm:p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="kasfolio-popup-title"
      aria-describedby="kasfolio-popup-msg"
      onClick={closeAndFocus}
    >
      <div
        className="w-full max-w-sm rounded-t-3xl border border-line border-b-[4px] border-b-[#CBD5E1] bg-card p-6 pb-[max(env(safe-area-inset-bottom),24px)] text-center shadow-[0_20px_50px_rgba(15,23,42,0.24)] animate-pop-shake sm:rounded-3xl sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-line sm:hidden" />

        {/* 3D Glossy Floating Icon Badge */}
        <div
          className={cx(
            "mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl border-b-[4px] bg-gradient-to-b text-3xl font-extrabold text-white shadow-[0_10px_24px_rgba(15,23,42,0.2)]",
            st.badgeBg,
            st.badgeBorder,
          )}
          aria-hidden
        >
          {st.icon}
        </div>

        <h3 id="kasfolio-popup-title" className="text-lg font-extrabold tracking-tight text-text">
          {popup.title ?? st.defaultTitle}
        </h3>
        <p id="kasfolio-popup-msg" className="mt-2 text-sm leading-relaxed text-muted">
          {popup.message}
        </p>

        <div className="mt-6">
          <Button type="button" variant={st.btnVariant} className="w-full" onClick={closeAndFocus}>
            {tone === "error" ? "Oke, Perbaiki Sekarang" : "Mengerti"}
          </Button>
        </div>
      </div>
    </div>
  );
}
