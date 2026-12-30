import { callAppsScript, jsonRes, readJsonBody } from "../_lib/sheets.js";
import { requireHrdSession } from "../_lib/auth.js";

export async function POST(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body || !Array.isArray(body.records) || body.records.length === 0) {
    return jsonRes({ ok: false, error: "Tidak ada data hasil untuk diimpor." }, 400);
  }

  const saved = [];
  const errors = [];
  for (const rec of body.records) {
    const res = await callAppsScript(
      "result.submit",
      {
        submissionId: rec.submissionId || rec.id || `imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        id: rec.id || "",
        testType: rec.testType || "DISC",
        inviteCode: "",
        candidateName: rec.candidateName,
        candidateEmail: rec.candidateEmail || "",
        candidatePhone: rec.candidatePhone || "",
        position: rec.position || "-",
        education: rec.education || "",
        durationSeconds: Number(rec.durationSeconds || 0),
        tabSwitches: Number(rec.tabSwitches || 0),
        completedAt: rec.completedAt || new Date().toISOString(),
        answers: rec.answers,
        scoreData: rec.scoreData,
        hrStatus: rec.hrStatus || "Baru",
        hrNotes: rec.hrNotes || "",
        actor: "hrd"
      },
      { ipHash: auth.ipHash }
    );
    if (res.ok) saved.push(res.result);
    else errors.push(res.error || "Gagal menyimpan satu data.");
  }

  return jsonRes({ ok: true, importedCount: saved.length, results: saved, errors }, 200);
}
