"use client";
import { useActionState, useState } from "react";
import { refundAction, type ActionResult } from "@/app/actions";
import { formatNominalInput, formatRupiah } from "@/lib/money";
import { Alert, Button, Field, inputClass } from "./ui";

/** Form refund di halaman detail transaksi (Blueprint F.7). */
export function RefundForm({
  originalId, originalType, remaining, defaultDate, idempotencyKey,
}: {
  originalId: string;
  originalType: "income" | "expense";
  remaining: number;
  defaultDate: string;
  idempotencyKey: string;
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(refundAction, {});
  const [open, setOpen] = useState(false);
  const [refundVal, setRefundVal] = useState("");
  const err = (f: string) => (state.field === f ? state.error : undefined);
  if (remaining <= 0) return <p className="text-sm text-muted">Seluruh nominal sudah di-refund.</p>;
  if (!open) {
    return (
      <Button type="button" variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        {originalType === "expense" ? "↩ Catat refund (uang kembali)" : "↩ Catat refund ke pelanggan"}
      </Button>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-line bg-card p-4">
      <div className="font-semibold">Refund</div>
      <p className="text-xs text-muted">
        {originalType === "expense"
          ? "Uang yang kembali ke kamu. Mengurangi pengeluaran kategori ini, bukan menambah pemasukan."
          : "Uang yang kamu kembalikan ke pelanggan. Mengurangi omzet/pemasukan, bukan menambah biaya."}{" "}
        Maksimal {formatRupiah(remaining)}.
      </p>
      {state.error && !state.field && <Alert>{state.error}</Alert>}
      <input type="hidden" name="originalId" value={originalId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <Field label="Nominal refund" error={err("amount")}>
        <input
          name="amount"
          inputMode="numeric"
          required
          value={refundVal}
          onChange={(e) => setRefundVal(formatNominalInput(e.target.value))}
          className={inputClass + " num"}
          placeholder="0"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tanggal" error={err("date")}>
          <input type="date" name="date" defaultValue={defaultDate} required className={inputClass} />
        </Field>
        <Field label="Jam"><input type="time" name="time" className={inputClass} /></Field>
      </div>
      <Field label="Keterangan (opsional)" error={err("description")}>
        <input name="description" maxLength={200} className={inputClass} placeholder="Contoh: barang dikembalikan" />
      </Field>
      {state.field === "walletId" && <Alert>{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Menyimpan..." : "Simpan refund"}</Button>
        <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Batal</Button>
      </div>
    </form>
  );
}
