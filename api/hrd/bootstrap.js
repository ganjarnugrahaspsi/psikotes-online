import { callAppsScript, jsonRes } from "../_lib/sheets.js";
import { requireHrdSession } from "../_lib/auth.js";

export async function GET(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const res = await callAppsScript("hrd.bootstrap", {}, { ipHash: auth.ipHash });
  if (!res.ok) return jsonRes({ ok: false, error: res.error }, res.statusCode || 502);
  return jsonRes(
    {
      ok: true,
      invitations: res.invitations || [],
      results: res.results || [],
      settings: res.settings || {}
    },
    200
  );
}
