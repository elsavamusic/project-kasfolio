import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth";

async function handler(req: Request) {
  const auth = await getAuth();
  return auth.handler(req);
}

export const GET = handler;
export const POST = handler;
// toNextJsHandler tetap diimpor supaya mudah dibandingkan dengan dokumentasi Better Auth.
void toNextJsHandler;
