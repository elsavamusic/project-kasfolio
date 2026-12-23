// @vitest-environment jsdom
/**
 * Regresi UI form (laporan 23 Des 2026: "kategori sudah dipilih tapi tetap stuck" di HP).
 * Semua ketukan ditiru lengkap (mousedown → mouseup → click) karena bug-nya terjadi di mousedown.
 */
import { act, createElement as h, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/app/actions";
import { ModernDatePicker } from "@/components/modern-date-picker";
import { ModernSelect } from "@/components/modern-select";
import { Field } from "@/components/ui";
import { useSafeForm } from "@/components/use-safe-form";

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.scrollIntoView = vi.fn();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const render = (el: React.ReactElement) => act(async () => root.render(el));
const field = (name: string) => host.querySelector<HTMLInputElement>(`[name="${name}"]`)!;

async function tap(el: Element) {
  for (const type of ["mousedown", "mouseup", "click"]) {
    await act(async () => {
      // Elemen yang sudah hilang dari layar tidak akan menerima event berikutnya.
      if (el.isConnected) el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
    });
  }
}

async function type(name: string, value: string) {
  const el = field(name);
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** Elemen versi HP = yang dirender lewat portal, di luar host. */
const inPortal = (selector: string, text: string) =>
  [...document.querySelectorAll(selector)].find((el) => !host.contains(el) && el.textContent?.trim() === text)!;

const OPTIONS = [
  { value: "", label: "Pilih kategori" },
  { value: "c1", label: "Makanan" },
];

describe("pemilih di layar HP", () => {
  it("ketukan pada kategori tersimpan sebagai pilihan", async () => {
    await render(h(ModernSelect, { name: "categoryId", required: true, options: OPTIONS }));
    await tap(host.querySelector("button")!);
    await tap(inPortal("[role=option]", "Makanan"));
    expect(field("categoryId").value).toBe("c1");
    expect(host.querySelector("button")!.textContent).toBe("Makanan");
  });

  it("ketukan pada tanggal tersimpan sebagai pilihan", async () => {
    await render(h(ModernDatePicker, { name: "date", defaultValue: "2026-12-23" }));
    await tap(host.querySelector("button")!);
    await tap(inPortal("button", "7"));
    expect(field("date").value).toBe("2026-12-07");
  });

  it("ketukan di luar tetap menutup daftar", async () => {
    await render(h(ModernSelect, { name: "categoryId", options: OPTIONS }));
    await tap(host.querySelector("button")!);
    await tap(document.body);
    expect(document.querySelector("[role=option]")).toBeNull();
  });

  it("field wajib yang kosong ditahan sebelum dikirim", async () => {
    await render(h(ModernSelect, { name: "categoryId", required: true, options: OPTIONS }));
    expect(field("categoryId").checkValidity()).toBe(false);
  });
});

describe("useSafeForm", () => {
  function Form({ action }: { action: (p: ActionResult, fd: FormData) => Promise<ActionResult> }) {
    const { formProps, err, generalError } = useSafeForm(action);
    const [cat, setCat] = useState("");
    return h(
      "form",
      formProps,
      h("p", { id: "umum" }, generalError("categoryId")),
      h("input", { name: "time", defaultValue: "08:00" }),
      h(Field, {
        label: "Kategori",
        error: err("categoryId"),
        children: h(ModernSelect, { name: "categoryId", value: cat, onChange: setCat, options: OPTIONS }),
      }),
    );
  }
  const submit = () => act(async () => host.querySelector("form")!.requestSubmit());

  it("gagal simpan → isian utuh → pilih kategori → simpan berhasil", async () => {
    const sent: Array<Record<string, unknown>> = [];
    const action = vi.fn(async (_p: ActionResult, fd: FormData): Promise<ActionResult> => {
      sent.push(Object.fromEntries(fd));
      return fd.get("categoryId") ? { ok: true } : { error: "Kategori wajib dipilih.", field: "categoryId" };
    });
    await render(h(Form, { action }));
    await type("time", "03:21");
    await submit();
    expect(host.querySelector("[role=alert]")?.textContent).toBe("Kategori wajib dipilih.");
    expect(field("time").value).toBe("03:21");

    await tap(host.querySelector("button")!);
    await tap(inPortal("[role=option]", "Makanan"));
    expect(host.querySelector("[role=alert]")).toBeNull();

    await submit();
    expect(sent.at(-1)).toEqual({ time: "03:21", categoryId: "c1" });
    expect(host.querySelector("[role=alert]")).toBeNull();
  });

  it("koneksi putus tidak menghilangkan form", async () => {
    await render(h(Form, { action: async () => { throw new TypeError("Failed to fetch"); } }));
    await type("time", "03:21");
    await submit();
    expect(host.querySelector("#umum")!.textContent).toContain("Koneksi bermasalah");
    expect(field("time").value).toBe("03:21");
  });
});
