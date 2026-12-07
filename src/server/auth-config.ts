/**
 * Konfigurasi login memakai Better Auth (pengganti Supabase Auth di blueprint,
 * karena database kita Neon). Data akun disimpan di tabel user/session/account/verification.
 */
import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { eq, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import * as schema from "@/db/schema";
import { existingAccountEmail, resetPasswordEmail, sendEmail, verificationEmail } from "./email";
import { ensurePersonalWorkspace } from "./workspaces";

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

function baseUrl() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

function trustedOrigins(): string[] {
  const origins = new Set<string>([baseUrl()]);
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:*");
    origins.add("http://127.0.0.1:*");
  }
  if (process.env.VERCEL || process.env.VERCEL_URL) {
    origins.add("https://*.vercel.app");
  }
  const extra = process.env.BETTER_AUTH_TRUSTED_ORIGINS;
  if (extra) {
    for (const raw of extra.split(",")) {
      const o = raw.trim().replace(/\/+$/, "");
      if (o) origins.add(o);
    }
  }
  return [...origins];
}

export function parseAllowedSignupEmails(raw = process.env.ALLOWED_SIGNUP_EMAILS): Set<string> {
  const set = new Set<string>();
  if (!raw) return set;
  for (const part of raw.split(",")) {
    const email = part.trim().toLowerCase();
    if (email) set.add(email);
  }
  return set;
}

export const QUICK_LOGIN_DOMAIN = "@local.kasfolio";

export function isQuickLoginEnabled(): boolean {
  const flag = process.env.ALLOW_QUICK_LOGIN?.trim().toLowerCase();
  if (flag === "false" || flag === "0") return false;
  if (flag === "true" || flag === "1") return true;
  return true;
}

export function parseAllowedQuickUsernames(raw = process.env.ALLOWED_QUICK_USERNAMES): Set<string> {
  const set = new Set<string>();
  if (!raw) return set;
  for (const part of raw.split(",")) {
    const u = part.trim().toLowerCase();
    if (u) set.add(u);
  }
  return set;
}

export function isQuickLoginEmailAllowed(email: string): boolean {
  if (!email.endsWith(QUICK_LOGIN_DOMAIN)) return false;
  if (!isQuickLoginEnabled()) return false;
  const allowlist = parseAllowedQuickUsernames();
  if (allowlist.size === 0) return true;
  const username = email.slice(0, -QUICK_LOGIN_DOMAIN.length);
  return allowlist.has(username);
}

export function createAuth(db: DB, opts: { plugins?: BetterAuthPlugin[] } = {}) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET wajib diisi di production.");
  }
  return betterAuth({
    appName: "Kasfolio",
    baseURL: baseUrl(),
    trustedOrigins: trustedOrigins(),
    secret: secret ?? "kasfolio-development-secret-jangan-dipakai-di-production",
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
    }),
    user: {
      additionalFields: {
        timezone: { type: "string", required: false, defaultValue: "Asia/Jakarta", input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60, // 1 jam (AC-04)
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        if (user.email.endsWith(QUICK_LOGIN_DOMAIN)) return;
        await sendEmail(resetPasswordEmail(user.email, user.name, url));
      },
      onExistingUserSignUp: async ({ user }) => {
        if (user.email.endsWith(QUICK_LOGIN_DOMAIN)) return;
        await sendEmail(existingAccountEmail(user.email, user.name, `${baseUrl()}/login`));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        if (user.email.endsWith(QUICK_LOGIN_DOMAIN)) return;
        await sendEmail(verificationEmail(user.email, user.name, url));
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 hari
      updateAge: 60 * 60 * 24,
    },
    rateLimit: {
      window: 60,
      max: 100,
      customRules: {
        // Batas per alamat IP. Dibuat lebih longgar dari penguncian akun (5x salah = kunci 15 menit)
        // supaya penguncian akun yang bekerja lebih dulu, sesuai AC-03.
        "/sign-in/email": { window: 60, max: 15 },
        "/sign-up/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
        "/send-verification-email": { window: 60, max: 3 },
      },
    },
    databaseHooks: {
      user: {
        create: {
          // Workspace "Pribadi" + kategori default dibuat otomatis (AC-01).
          after: async (u) => {
            await ensurePersonalWorkspace(db, u.id);
          },
        },
      },
    },
    hooks: {
      // Batasi pendaftaran jika ALLOWED_SIGNUP_EMAILS diisi, dan kunci login 15 menit setelah 5x salah (AC-03).
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email") {
          const email = String((ctx.body as { email?: string } | undefined)?.email ?? "").trim().toLowerCase();
          if (email.endsWith(QUICK_LOGIN_DOMAIN)) {
            if (!isQuickLoginEmailAllowed(email)) {
              throw new APIError("FORBIDDEN", {
                code: "SIGNUP_RESTRICTED",
                message: "Pendaftaran cepat untuk username ini tidak diizinkan.",
              });
            }
            return;
          }
          const allowed = parseAllowedSignupEmails();
          if (allowed.size > 0 && !allowed.has(email)) {
            throw new APIError("FORBIDDEN", {
              code: "SIGNUP_RESTRICTED",
              message: "Pendaftaran saat ini khusus undangan.",
            });
          }
          return;
        }
        if (ctx.path !== "/sign-in/email") return;
        const email = String((ctx.body as { email?: string } | undefined)?.email ?? "").trim().toLowerCase();
        if (!email) return;
        const [row] = await db.select().from(schema.loginAttempts).where(eq(schema.loginAttempts.email, email));
        if (row?.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
          const minutes = Math.ceil((row.lockedUntil.getTime() - Date.now()) / 60000);
          throw new APIError("TOO_MANY_REQUESTS", {
            code: "ACCOUNT_LOCKED",
            message: `Terlalu banyak percobaan gagal. Coba lagi dalam ${minutes} menit.`,
          });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email") return;
        const email = String((ctx.body as { email?: string } | undefined)?.email ?? "").trim().toLowerCase();
        if (!email) return;
        const returned = ctx.context.returned;
        if (isAPIError(returned)) {
          if (returned.statusCode !== 401) return; // hanya password/email salah yang dihitung
          const [row] = await db
            .insert(schema.loginAttempts)
            .values({ email, failedCount: 1, updatedAt: new Date() })
            .onConflictDoUpdate({
              target: schema.loginAttempts.email,
              set: { failedCount: sql`${schema.loginAttempts.failedCount} + 1`, updatedAt: new Date() },
            })
            .returning();
          if (row.failedCount >= MAX_FAILED_LOGINS) {
            await db
              .update(schema.loginAttempts)
              .set({ failedCount: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) })
              .where(eq(schema.loginAttempts.email, email));
          }
        } else {
          await db.delete(schema.loginAttempts).where(eq(schema.loginAttempts.email, email));
        }
      }),
    },
    plugins: opts.plugins ?? [],
  });
}

export type Auth = ReturnType<typeof createAuth>;
