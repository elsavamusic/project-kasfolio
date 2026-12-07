import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Penjaga ringan di lapisan proxy Next.js 16 (hanya cek keberadaan cookie sesi,
 * tanpa query database). Verifikasi sesi yang sebenarnya tetap dilakukan di
 * `requireUser()` pada setiap halaman dan Server Action.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/transaksi/:path*",
    "/wallet/:path*",
    "/kategori/:path*",
    "/impor/:path*",
    "/usaha/:path*",
    "/hutang/:path*",
    "/log/:path*",
    "/sampah/:path*",
    "/menu/:path*",
    "/pengaturan/:path*",
  ],
};
