import { callAppsScript, jsonRes, readJsonBody } from "../_lib/sheets.js";
import { requireHrdSession } from "../_lib/auth.js";

export async function PATCH(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body || !body.resultId) {
    return jsonRes({ ok: false, error: "resultId wajib diisi." }, 400);
  }

  const res = await callAppsScript(
    "evaluation.upsert",
    {
      resultId: body.resultId,
      hrStatus: body.hrStatus,
      hrNotes: body.hrNotes,
      expectedUpdatedAt: body.expectedUpdatedAt || "",
      reviewedBy: "hrd"
    },
    { ipHash: auth.ipHash }
  );
  if (!res.ok) return jsonRes({ ok: false, error: res.error }, res.statusCode || 400);
  return jsonRes({ ok: true, evaluation: res.evaluation }, 200);
}
