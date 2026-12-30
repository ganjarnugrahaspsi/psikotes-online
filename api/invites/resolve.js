import { callAppsScript, jsonRes } from "../_lib/sheets.js";
import { getIpHash } from "../_lib/auth.js";

export async function GET(request) {
  const url = new URL(request.url);
  const code = (url.searchParams.get("code") || "").trim().toUpperCase();
  if (!code || code.length < 4 || code.length > 40) {
    return jsonRes({ ok: false, error: "Kode undangan tidak valid." }, 400);
  }

  const result = await callAppsScript("invite.resolve", { code }, { ipHash: getIpHash(request) });
  if (!result.ok) {
    return jsonRes({ ok: false, error: result.error }, result.statusCode || 400);
  }
  return jsonRes({ ok: true, invite: result.invite }, 200);
}
