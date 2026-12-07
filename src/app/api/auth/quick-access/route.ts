import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import { getAuth } from "@/server/auth";
import { isQuickLoginEnabled, parseAllowedQuickUsernames, QUICK_LOGIN_DOMAIN } from "@/server/auth-config";

export const dynamic = "force-dynamic";

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;

function syntheticEmail(username: string): string {
  return `${username}${QUICK_LOGIN_DOMAIN}`;
}

/**
 * Login & pendaftaran cepat berbasis username (tanpa perlu verifikasi email).
 * Cocok untuk pemakaian pribadi / pasangan / uji coba awal sebelum Resend aktif.
 * Dapat dibatasi lewat `ALLOWED_QUICK_USERNAMES` atau dimatikan lewat `ALLOW_QUICK_LOGIN=false`.
 */
export async function POST(req: Request) {
  if (!isQuickLoginEnabled()) {
    return NextResponse.json(
      { error: "Login cepat tanpa email sedang dinonaktifkan." },
      { status: 403 },
    );
  }

  let body: { mode?: string; username?: string; password?: string; name?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const mode = body.mode === "register" ? "register" : "login";
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const name = String(body.name ?? "").trim();

  if (!USERNAME_RE.test(username)) {
    return NextResponse.json(
      { error: "Username harus 3–30 karakter (huruf kecil, angka, titik, underscore, atau strip)." },
      { status: 400 },
    );
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password minimal 8 karakter." }, { status: 400 });
  }

  const allowlist = parseAllowedQuickUsernames();
  if (allowlist.size > 0 && !allowlist.has(username)) {
    return NextResponse.json({ error: "Username ini tidak termasuk daftar akses yang diizinkan." }, { status: 403 });
  }

  const email = syntheticEmail(username);
  const db = await getDb();
  const auth = await getAuth();

  if (mode === "register") {
    const displayName = name || username;
    if (displayName.length > 80) {
      return NextResponse.json({ error: "Nama maksimal 80 karakter." }, { status: 400 });
    }
    const [exists] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email));
    if (exists) {
      return NextResponse.json({ error: "Username sudah dipakai. Pilih tab Masuk atau gunakan username lain." }, { status: 409 });
    }

    try {
      await auth.api.signUpEmail({
        body: { email, password, name: displayName },
        headers: req.headers,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal membuat akun cepat.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    // Aktifkan langsung tanpa perlu klik link email
    await db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.email, email));
  }

  // Jalankan sign-in resmi Better Auth agar cookie sesi & penguncian brute-force 5x tetap berjalan normal.
  const origin = req.headers.get("origin") ?? new URL(req.url).origin;
  const signInUrl = new URL("/api/auth/sign-in/email", origin);
  const signInReq = new Request(signInUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      "user-agent": req.headers.get("user-agent") ?? "kasfolio-quick-access",
    },
    body: JSON.stringify({ email, password }),
  });

  const authRes = await auth.handler(signInReq);
  if (!authRes.ok) {
    if (authRes.status === 429) {
      const text = await authRes.text().catch(() => "");
      const m = /Coba lagi dalam \d+ menit/.exec(text);
      return NextResponse.json(
        { error: m ? `Terlalu banyak percobaan gagal. ${m[0]}.` : "Terlalu banyak percobaan. Coba lagi nanti." },
        { status: 429 },
      );
    }
    return NextResponse.json({ error: "Username atau password salah." }, { status: 401 });
  }

  const out = NextResponse.json({ ok: true, username }, { status: 200 });
  const cookies = typeof authRes.headers.getSetCookie === "function" ? authRes.headers.getSetCookie() : [];
  if (cookies.length > 0) {
    for (const c of cookies) out.headers.append("set-cookie", c);
  } else {
    const setCookie = authRes.headers.get("set-cookie");
    if (setCookie) out.headers.set("set-cookie", setCookie);
  }
  return out;
}
