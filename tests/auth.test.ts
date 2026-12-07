import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { DB } from "@/db/client";
import * as schema from "@/db/schema";
import { createAuth, type Auth } from "@/server/auth-config";
import { outbox } from "@/server/email";
import { setupTestDb } from "./helpers";

let db: DB;
let close: () => Promise<void>;
let auth: Auth;

beforeAll(async () => {
  ({ db, close } = await setupTestDb());
  auth = createAuth(db);
});
afterAll(async () => close());
beforeEach(() => {
  outbox.length = 0;
});

const H = () => new Headers({ "user-agent": "vitest" });
let n = 0;
const email = () => `user${++n}-${Date.now()}@contoh.id`;

async function signUp(e: string, password = "rahasia123", name = "Budi") {
  return auth.api.signUpEmail({ body: { email: e, password, name }, headers: H() });
}
/** Login lewat HTTP sungguhan (sama seperti dari browser). */
async function signIn(e: string, password: string) {
  return auth.handler(
    new Request("http://localhost:3000/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", "user-agent": "vitest" },
      body: JSON.stringify({ email: e, password }),
    }),
  );
}
function linkFrom(text: string) {
  const m = /(http\S+)/.exec(text);
  if (!m) throw new Error("link tidak ditemukan di email");
  return m[1];
}
async function verify(e: string) {
  const mail = outbox.find((m) => m.to === e && m.subject.includes("Verifikasi"));
  if (!mail) throw new Error("email verifikasi tidak ada");
  const token = new URL(linkFrom(mail.text)).searchParams.get("token")!;
  await auth.api.verifyEmail({ query: { token }, headers: H() });
}

describe("Akun dan email (bagian 7)", () => {
  it("TC-140/TC-100 daftar → email verifikasi terkirim, workspace Pribadi + kategori dibuat", async () => {
    const e = email();
    await signUp(e);
    const mail = outbox.find((m) => m.to === e);
    expect(mail?.subject).toMatch(/Verifikasi/);
    expect(mail?.html).toContain("Verifikasi email");
    const [u] = await db.select().from(schema.user).where(eq(schema.user.email, e));
    expect(u.emailVerified).toBe(false);
    expect(u.timezone).toBe("Asia/Jakarta");
    const ws = await db.select().from(schema.workspaces).where(eq(schema.workspaces.ownerId, u.id));
    expect(ws.map((w) => [w.name, w.type])).toEqual([["Pribadi", "personal"]]);
    const cats = await db.select().from(schema.categories).where(eq(schema.categories.workspaceId, ws[0].id));
    expect(cats.length).toBeGreaterThan(10);
    const mem = await db.select().from(schema.workspaceMembers).where(eq(schema.workspaceMembers.userId, u.id));
    expect(mem.map((m) => m.role)).toEqual(["owner"]);
  });

  it("TC-141 email sudah terdaftar → tidak ada akun baru", async () => {
    const e = email();
    await signUp(e, "rahasia123", "Asli");
    outbox.length = 0;
    await signUp(e, "lainlagi123", "Peniru").catch(() => null);
    const users = await db.select().from(schema.user).where(eq(schema.user.email, e));
    expect(users).toHaveLength(1);
    expect(users[0].name).toBe("Asli");
    // Pemilik asli diberi tahu lewat email.
    expect(outbox.some((m) => m.to === e && /sudah punya akun|mencoba mendaftar/i.test(m.subject + m.text))).toBe(true);
    // Huruf besar/kecil tidak membuat akun baru.
    await signUp(e.toUpperCase()).catch(() => null);
    expect((await db.select().from(schema.user)).filter((x) => x.email.toLowerCase() === e)).toHaveLength(1);
  });

  it("TC-142 password < 8 karakter ditolak", async () => {
    const e = email();
    await expect(signUp(e, "1234567")).rejects.toThrow();
    expect(await db.select().from(schema.user).where(eq(schema.user.email, e))).toHaveLength(0);
  });

  it("TC-143 login sebelum verifikasi ditolak", async () => {
    const e = email();
    await signUp(e);
    const res = await signIn(e, "rahasia123");
    expect(res.status).toBe(403);
  });

  it("TC-144/145 5x salah → dikunci 15 menit walau password benar", async () => {
    const e = email();
    await signUp(e);
    await verify(e);
    // Gagal 4x lalu berhasil → hitungan di-reset.
    for (let i = 0; i < 4; i++) expect((await signIn(e, "salahsalah")).status).toBe(401);
    expect((await signIn(e, "rahasia123")).status).toBe(200);
    for (let i = 0; i < 4; i++) expect((await signIn(e, "salahsalah")).status).toBe(401);
    expect((await signIn(e, "rahasia123")).status).toBe(200);
    // 5x salah berturut-turut.
    for (let i = 0; i < 5; i++) expect((await signIn(e, "salahsalah")).status).toBe(401);
    const locked = await signIn(e, "rahasia123");
    expect(locked.status).toBe(429);
    expect(await locked.text()).toMatch(/Coba lagi dalam 15 menit/);
    // Setelah 15 menit lewat, bisa login lagi.
    await db.update(schema.loginAttempts).set({ lockedUntil: new Date(Date.now() - 1000) }).where(eq(schema.loginAttempts.email, e));
    expect((await signIn(e, "rahasia123")).status).toBe(200);
  });

  it("TC-146/147 reset password: link 1 jam, password lama tidak berlaku, link sekali pakai", async () => {
    const e = email();
    await signUp(e);
    await verify(e);
    await auth.api.requestPasswordReset({ body: { email: e, redirectTo: "/reset-password" }, headers: H() });
    const mail = outbox.find((m) => m.to === e && /Reset password/.test(m.subject));
    expect(mail).toBeTruthy();
    expect(mail!.text).toMatch(/1 jam/);
    const link = linkFrom(mail!.text);
    const token = new URL(link).pathname.split("/").pop()!;
    const [v] = await db.select().from(schema.verification).where(eq(schema.verification.identifier, `reset-password:${token}`));
    const minutes = (v.expiresAt.getTime() - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(55);
    expect(minutes).toBeLessThanOrEqual(60);
    await auth.api.resetPassword({ body: { newPassword: "passwordbaru1", token }, headers: H() });
    expect((await signIn(e, "rahasia123")).status).toBe(401);
    expect((await signIn(e, "passwordbaru1")).status).toBe(200);
    await expect(auth.api.resetPassword({ body: { newPassword: "lagilagi123", token }, headers: H() })).rejects.toThrow();
    // Token kedaluwarsa juga ditolak.
    await auth.api.requestPasswordReset({ body: { email: e, redirectTo: "/reset-password" }, headers: H() });
    const mail2 = outbox.filter((m) => m.to === e && /Reset password/.test(m.subject)).pop()!;
    const token2 = new URL(linkFrom(mail2.text)).pathname.split("/").pop()!;
    await db.update(schema.verification).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.verification.identifier, `reset-password:${token2}`));
    await expect(auth.api.resetPassword({ body: { newPassword: "lagilagi123", token: token2 }, headers: H() })).rejects.toThrow();
  });

  it("TC-148 reset untuk email tidak terdaftar: respons sama, tidak ada email", async () => {
    const res = await auth.api.requestPasswordReset({ body: { email: "tidakada@contoh.id", redirectTo: "/reset-password" }, headers: H() });
    expect(res).toMatchObject({ status: true });
    expect(outbox).toHaveLength(0);
  });

  it("TC-129 logout mengakhiri sesi", async () => {
    const e = email();
    await signUp(e);
    await verify(e);
    const res = await signIn(e, "rahasia123");
    const cookie = res.headers.get("set-cookie")!.split(";")[0];
    const h = new Headers({ cookie });
    expect((await auth.api.getSession({ headers: h }))?.user.email).toBe(e);
    await auth.api.signOut({ headers: h });
    expect(await auth.api.getSession({ headers: h })).toBeNull();
  });

  it("ALLOWED_SIGNUP_EMAILS membatasi pendaftaran hanya ke email yang diizinkan", async () => {
    const allowed = email();
    const blocked = email();
    const prev = process.env.ALLOWED_SIGNUP_EMAILS;
    process.env.ALLOWED_SIGNUP_EMAILS = `  ${allowed.toUpperCase()} , lain@contoh.id `;
    try {
      const denied = await auth.handler(
        new Request("http://localhost:3000/api/auth/sign-up/email", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000", "user-agent": "vitest" },
          body: JSON.stringify({ email: blocked, password: "rahasia123", name: "Orang Asing" }),
        }),
      );
      expect(denied.status).toBe(403);
      expect(await denied.text()).toContain("SIGNUP_RESTRICTED");
      expect(await db.select().from(schema.user).where(eq(schema.user.email, blocked))).toHaveLength(0);

      const ok = await auth.handler(
        new Request("http://localhost:3000/api/auth/sign-up/email", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000", "user-agent": "vitest" },
          body: JSON.stringify({ email: allowed, password: "rahasia123", name: "Pemilik" }),
        }),
      );
      expect(ok.status).toBe(200);
      expect(await db.select().from(schema.user).where(eq(schema.user.email, allowed))).toHaveLength(1);
    } finally {
      if (prev === undefined) delete process.env.ALLOWED_SIGNUP_EMAILS;
      else process.env.ALLOWED_SIGNUP_EMAILS = prev;
    }
  });
});
