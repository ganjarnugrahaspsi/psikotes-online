import { jsonRes } from "../_lib/sheets.js";
import { requireHrdSession } from "../_lib/auth.js";

export async function GET(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return jsonRes({ ok: true, authenticated: false }, 200);
  return jsonRes({ ok: true, authenticated: true, exp: auth.session.exp }, 200);
}
