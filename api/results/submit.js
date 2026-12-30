import { callAppsScript, jsonRes, readJsonBody } from "../_lib/sheets.js";
import { getIpHash } from "../_lib/auth.js";

export async function POST(request) {
  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") {
    return jsonRes({ ok: false, error: "Body request tidak valid." }, 400);
  }

  const required = ["submissionId", "testType", "candidateName", "position", "answers", "scoreData"];
  for (const field of required) {
    if (body[field] === undefined || body[field] === null || body[field] === "") {
      return jsonRes({ ok: false, error: `Field '${field}' wajib diisi.` }, 400);
    }
  }

  const allowedTypes = ["DISC", "PAPI", "CFIT"];
  if (!allowedTypes.includes(String(body.testType).toUpperCase())) {
    return jsonRes({ ok: false, error: "Jenis tes tidak valid." }, 400);
  }

  const res = await callAppsScript(
    "result.submit",
    {
      submissionId: String(body.submissionId),
      testType: String(body.testType).toUpperCase(),
      inviteCode: String(body.inviteCode || "").trim().toUpperCase(),
      candidateName: String(body.candidateName || "").trim(),
      candidateEmail: String(body.candidateEmail || "").trim(),
      candidatePhone: String(body.candidatePhone || "").trim(),
      position: String(body.position || "").trim(),
      education: String(body.education || "").trim(),
      durationSeconds: Number(body.durationSeconds || 0),
      tabSwitches: Number(body.tabSwitches || 0),
      completedAt: body.completedAt || new Date().toISOString(),
      answers: body.answers,
      scoreData: body.scoreData,
      actor: "candidate"
    },
    { ipHash: getIpHash(request) }
  );

  if (!res.ok) {
    return jsonRes({ ok: false, error: res.error }, res.statusCode || 400);
  }
  return jsonRes({ ok: true, duplicate: Boolean(res.duplicate), result: res.result }, res.duplicate ? 200 : 201);
}
