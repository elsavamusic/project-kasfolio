"use client";
import { createAuthClient } from "better-auth/react";

/** Dipakai di halaman login/daftar/reset (berjalan di browser). */
export const authClient = createAuthClient();
