"use client";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { ActionResult } from "@/app/actions";
import { friendlyInvalidMessage, isFormField, notifyPopup } from "./validation-popup";

type ServerAction = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;

/** Server Action + pengaman koneksi putus: tanpa ini halaman error menggantikan form dan isian hilang. */
function withConnectionGuard(action: ServerAction): ServerAction {
  return async (prev, fd) => {
    try {
      return await action(prev, fd);
    } catch (err) {
      unstable_rethrow(err); // redirect setelah berhasil simpan harus tetap jalan
      return { error: "Koneksi bermasalah. Isianmu masih ada, coba simpan lagi." };
    }
  };
}

/**
 * Pengganti `useActionState` untuk semua form.
 * `<form action={fn}>` di React 19 mengosongkan form setiap aksi selesai, termasuk saat GAGAL.
 * Di sini form dikirim lewat onSubmit sehingga isian user tetap utuh, ditambah:
 * - error tampil di field-nya dan hilang begitu field itu diperbaiki;
 * - layar menggulir ke field yang salah.
 */
export function useSafeForm(
  serverAction: ServerAction,
  { popupTitle, resetOnSuccess = false }: { popupTitle?: string; resetOnSuccess?: boolean } = {},
) {
  const [guarded] = useState(() => withConnectionGuard(serverAction));
  const [state, action, pending] = useActionState<ActionResult, FormData>(guarded, {});
  const [dismissed, setDismissed] = useState<ActionResult | null>(null);
  const [missing, setMissing] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    const form = formRef.current;
    if (state.error) {
      const el = state.field ? (form?.querySelector<HTMLElement>(`[name="${state.field}"]`) ?? null) : null;
      if (popupTitle) notifyPopup({ tone: "error", title: popupTitle, message: state.error, focusEl: el });
      else if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus({ preventScroll: true });
      }
    } else if (state.ok && resetOnSuccess) {
      form?.reset();
    }
  }, [state, popupTitle, resetOnSuccess]);

  function clear(field?: string) {
    if (!field || state.field === field) setDismissed(state);
    setMissing((prev) => {
      if (!field) return {};
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  const formProps = {
    action,
    onSubmit(e: React.FormEvent<HTMLFormElement>) {
      e.preventDefault();
      if (pending) return;
      const form = e.currentTarget;
      formRef.current = form;
      setMissing({});
      const fd = new FormData(form);
      startTransition(() => action(fd));
    },
    onInput(e: React.FormEvent<HTMLFormElement>) {
      if (isFormField(e.target) && e.target.name) clear(e.target.name);
    },
    onInvalidCapture(e: React.FormEvent<HTMLFormElement>) {
      const el = e.target;
      if (!isFormField(el) || !el.name) return;
      const message = friendlyInvalidMessage(el);
      const name = el.name;
      setMissing((prev) => ({ ...prev, [name]: message }));
    },
  };

  const err = (field: string) =>
    missing[field] ?? (state.field === field && dismissed !== state ? state.error : undefined);

  /** Error yang tidak punya tempat di field mana pun; `shown` = field yang menampilkan `err()` sendiri. */
  const generalError = (...shown: string[]) =>
    state.error && dismissed !== state && !(state.field && shown.includes(state.field)) ? state.error : undefined;

  return { state, pending, formProps, err, generalError, clear };
}
