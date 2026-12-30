import { callAppsScript, jsonRes, readJsonBody } from "../_lib/sheets.js";
import {
  createSessionToken,
  hashPinNode,
  makeSessionCookie,
  requireHrdSession,
  verifyPinRecord
} from "../_lib/auth.js";

export async function PATCH(request) {
  const auth = await requireHrdSession(request);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") {
    return jsonRes({ ok: false, error: "Body request tidak valid." }, 400);
  }

  const updatePayload = {
    companyName: body.companyName,
    defaultDurationMinutes: body.defaultDurationMinutes,
    defaultPapiDurationMinutes: body.defaultPapiDurationMinutes,
    defaultShowResultToCandidate: body.defaultShowResultToCandidate,
    allowOpenAccess: body.allowOpenAccess,
    expectedUpdatedAt: body.expectedUpdatedAt || ""
  };

  let pinChanged = false;
  if (body.newPin) {
    const currentPin = String(body.currentPin || "").trim();
    const newPin = String(body.newPin || "").trim();
    if (!currentPin) {
      return jsonRes({ ok: false, error: "PIN saat ini wajib diisi untuk mengganti PIN." }, 400);
    }
    if (newPin.length < 6) {
      return jsonRes({ ok: false, error: "PIN baru minimal 6 karakter." }, 400);
    }

    const pinRes = await callAppsScript("auth.getPinRecord", {}, { ipHash: auth.ipHash });
    if (!pinRes.ok || !verifyPinRecord(currentPin, pinRes.pin)) {
      return jsonRes({ ok: false, error: "PIN saat ini salah." }, 401);
    }

    const hashed = hashPinNode(newPin);
    updatePayload.newPinHash = hashed.hash;
    updatePayload.newPinSalt = hashed.salt;
    updatePayload.newPinAlgo = hashed.algo;
    updatePayload.newPinIterations = hashed.iterations;
    pinChanged = true;
  }

  const res = await callAppsScript("settings.update", updatePayload, { ipHash: auth.ipHash });
  if (!res.ok) return jsonRes({ ok: false, error: res.error, latest: res.latest }, res.statusCode || 400);

  const headers = {};
  if (pinChanged && res.sessionVersion) {
    headers["Set-Cookie"] = makeSessionCookie(createSessionToken(res.sessionVersion));
  }

  return jsonRes({ ok: true, settings: res.settings, pinChanged }, 200, headers);
}
