import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { DB } from "@/db/client";
import { transactions } from "@/db/schema";
import { createTransaction } from "@/server/transactions";
import { createWallet } from "@/server/wallets";
import { createTestUser, setupTestDb } from "./helpers";

const ctx = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/server/auth", () => ({ requireUser: async () => ctx.current }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));

let db: DB;
let close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await setupTestDb()));
afterAll(async () => close());

it("edit transaksi: catatan yang dikosongkan ikut terhapus, tanpa field catatan tidak berubah", async () => {
  const { saveTransactionAction } = await import("@/app/actions");
  const u = await createTestUser(db);
  ctx.current = { user: { id: u.id }, db };
  const w = await createWallet(db, u.id, { workspaceId: u.workspaceId, name: "Dompet", walletType: "cash", openingBalance: 100_000, openingDate: "2026-10-01" });
  const categoryId = u.cat("Gaji", "income");
  const tx = await createTransaction(db, u.id, { walletId: w.id, type: "income", amount: 5000, categoryId, date: "2026-11-06", description: "Uji", notes: "catatan lama" });
  const read = async () => (await db.select().from(transactions).where(eq(transactions.id, tx.id)))[0];
  const edit = async (extra: Record<string, string>) => {
    const fd = new FormData();
    const base = { mode: "income", id: tx.id, version: String((await read()).version), walletId: w.id, amount: "5.000", categoryId, date: "2026-11-06", description: "Uji" };
    for (const [k, v] of Object.entries({ ...base, ...extra })) fd.set(k, v);
    const r = await saveTransactionAction({}, fd);
    expect(r?.error).toBeUndefined();
    return (await read()).notes;
  };
  expect(await edit({})).toBe("catatan lama");
  expect(await edit({ notes: "" })).toBeNull();
});
