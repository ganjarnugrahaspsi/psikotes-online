import { callAppsScript, jsonRes, readJsonBody } from "../_lib/sheets.js";
import { requireHrdSession } from "../_lib/auth.js";

export async function POST(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body || !body.candidateName || !body.position) {
    return jsonRes({ ok: false, error: "Nama kandidat dan posisi wajib diisi." }, 400);
  }

  const res = await callAppsScript("invite.create", body, { ipHash: auth.ipHash });
  if (!res.ok) return jsonRes({ ok: false, error: res.error }, res.statusCode || 400);
  return jsonRes({ ok: true, invitation: res.invitation }, 201);
}

export async function PATCH(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body || !body.id) {
    return jsonRes({ ok: false, error: "ID undangan wajib disertakan." }, 400);
  }

  const res = await callAppsScript("invite.update", body, { ipHash: auth.ipHash });
  if (!res.ok) return jsonRes({ ok: false, error: res.error, latest: res.latest }, res.statusCode || 400);
  return jsonRes({ ok: true, invitation: res.invitation }, 200);
}

export async function DELETE(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  let id = url.searchParams.get("id") || "";
  if (!id) {
    const body = await readJsonBody(request);
    id = body && body.id ? String(body.id) : "";
  }
  if (!id) return jsonRes({ ok: false, error: "ID undangan wajib disertakan." }, 400);

  const res = await callAppsScript("invite.delete", { id }, { ipHash: auth.ipHash });
  if (!res.ok) return jsonRes({ ok: false, error: res.error }, res.statusCode || 400);
  return jsonRes({ ok: true, deletedId: res.deletedId }, 200);
}
