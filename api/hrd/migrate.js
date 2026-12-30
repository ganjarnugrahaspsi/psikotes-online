import { callAppsScript, jsonRes, readJsonBody } from "../_lib/sheets.js";
import { requireHrdSession } from "../_lib/auth.js";

export async function POST(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") {
    return jsonRes({ ok: false, error: "Payload migrasi tidak valid." }, 400);
  }

  const res = await callAppsScript(
    "migrate.bulk",
    {
      invitations: Array.isArray(body.invitations) ? body.invitations : [],
      results: Array.isArray(body.results) ? body.results : [],
      settings: body.settings || null
    },
    { ipHash: auth.ipHash, timeoutMs: 55000 }
  );

  if (!res.ok) return jsonRes({ ok: false, error: res.error }, res.statusCode || 500);
  return jsonRes(
    {
      ok: true,
      migratedInv: res.migratedInv || 0,
      migratedRes: res.migratedRes || 0,
      skippedRes: res.skippedRes || 0
    },
    200
  );
}
