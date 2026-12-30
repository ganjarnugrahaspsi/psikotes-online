import { callAppsScript, jsonRes, readJsonBody } from "../_lib/sheets.js";
import { requireHrdSession } from "../_lib/auth.js";

export async function DELETE(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  let id = url.searchParams.get("id") || "";
  if (!id) {
    const body = await readJsonBody(request);
    id = body && body.id ? String(body.id) : "";
  }
  if (!id) return jsonRes({ ok: false, error: "ID hasil wajib disertakan." }, 400);

  const res = await callAppsScript("result.delete", { id }, { ipHash: auth.ipHash });
  if (!res.ok) return jsonRes({ ok: false, error: res.error }, res.statusCode || 400);
  return jsonRes({ ok: true, deletedId: res.deletedId }, 200);
}
