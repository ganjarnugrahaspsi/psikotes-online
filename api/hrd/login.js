import { callAppsScript, jsonRes, readJsonBody } from "../_lib/sheets.js";
import {
  createSessionToken,
  getIpHash,
  hashPinNode,
  makeSessionCookie,
  verifyPinRecord
} from "../_lib/auth.js";

export async function POST(request) {
  const body = await readJsonBody(request);
  const pinInput = String(body && body.pin ? body.pin : "").trim();
  if (!pinInput) {
    return jsonRes({ ok: false, error: "PIN HRD wajib diisi." }, 400);
  }

  const ipHash = getIpHash(request);
  const pinRes = await callAppsScript("auth.getPinRecord", {}, { ipHash });
  if (!pinRes.ok) {
    return jsonRes(
      { ok: false, error: pinRes.error || "Gagal memverifikasi PIN." },
      pinRes.statusCode || 500
    );
  }

  let pinRec = pinRes.pin || {};
  let valid = false;

  // Bootstrap otomatis hanya jika Sheets belum punya PIN dan env INITIAL_HRD_PIN di-set
  if (!pinRec.hash && process.env.INITIAL_HRD_PIN) {
    if (pinInput === String(process.env.INITIAL_HRD_PIN).trim()) {
      const hashed = hashPinNode(pinInput);
      const initRes = await callAppsScript("auth.initPinIfEmpty", hashed, { ipHash });
      if (initRes.ok) {
        valid = true;
        pinRec.sessionVersion = 1;
      }
    }
  } else if (!pinRec.hash) {
    return jsonRes(
      {
        ok: false,
        error: "PIN HRD belum disiapkan di server. Set BOOTSTRAP_HRD_PIN di Script Properties lalu jalankan setup(), atau set INITIAL_HRD_PIN di Vercel."
      },
      500
    );
  } else {
    valid = verifyPinRecord(pinInput, pinRec);
  }

  if (!valid) {
    const failRes = await callAppsScript("auth.recordFailure", {}, { ipHash });
    const count = failRes && failRes.state ? failRes.state.count : 0;
    const locked = count >= 5;
    return jsonRes(
      {
        ok: false,
        error: locked
          ? "Terlalu banyak percobaan login gagal. Akun dikunci sementara selama 15 menit."
          : `PIN HRD salah. (${count}/5 percobaan sebelum kunci sementara)`
      },
      locked ? 429 : 401
    );
  }

  await callAppsScript("auth.recordSuccess", {}, { ipHash });

  // Upgrade hash lama gas-sha256-iter ke node-scrypt saat login sukses (opsional/halus)
  const token = createSessionToken(pinRec.sessionVersion || 1);
  return jsonRes(
    { ok: true, authenticated: true },
    200,
    { "Set-Cookie": makeSessionCookie(token) }
  );
}
