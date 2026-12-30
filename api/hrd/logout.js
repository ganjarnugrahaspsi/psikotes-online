import { jsonRes } from "../_lib/sheets.js";
import { clearSessionCookie } from "../_lib/auth.js";

export async function POST() {
  return jsonRes({ ok: true, authenticated: false }, 200, { "Set-Cookie": clearSessionCookie() });
}
