import crypto from "node:crypto";
import { callAppsScript, jsonRes } from "./sheets.js";

const COOKIE_NAME = "psikotes_hrd_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 jam

function getSigningSecret() {
  const s = process.env.SESSION_SIGNING_SECRET;
  if (!s || s.length < 16) {
    throw new Error("SESSION_SIGNING_SECRET belum dikonfigurasi (minimal 16 karakter) di Vercel.");
  }
  return s;
}

function getPepper() {
  return process.env.HRD_PIN_PEPPER || "";
}

export function getIpHash(request) {
  const fwd = request.headers.get("x-forwarded-for") || "";
  const ip = fwd.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
  return crypto
    .createHash("sha256")
    .update(ip + "|" + (process.env.SESSION_SIGNING_SECRET || "ip"))
    .digest("hex")
    .slice(0, 24);
}

export function hashPinNode(pin) {
  const salt = crypto.randomBytes(16).toString("hex");
  const peppered = String(pin) + getPepper();
  const hash = crypto.scryptSync(peppered, salt, 32).toString("hex");
  return { hash, salt, algo: "node-scrypt", iterations: 16384 };
}

function hashPinGasCompat(pin, salt, iterations) {
  let acc = String(salt) + ":" + String(pin);
  const iters = Math.max(1000, Math.min(5000, Number(iterations || 2000)));
  for (let i = 0; i < iters; i++) {
    acc = crypto
      .createHash("sha256")
      .update(acc + ":" + i, "utf8")
      .digest("hex");
  }
  return acc;
}

export function safeEqualHex(a, b) {
  try {
    const ba = Buffer.from(String(a || ""), "utf8");
    const bb = Buffer.from(String(b || ""), "utf8");
    if (ba.length !== bb.length || ba.length === 0) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch (_) {
    return false;
  }
}

export function verifyPinRecord(inputPin, pinRecord) {
  if (!pinRecord || !pinRecord.hash || !pinRecord.salt) return false;
  if (pinRecord.algo === "gas-sha256-iter") {
    const computed = hashPinGasCompat(inputPin, pinRecord.salt, pinRecord.iterations || 2000);
    return safeEqualHex(computed, pinRecord.hash);
  }
  const peppered = String(inputPin) + getPepper();
  const computed = crypto.scryptSync(peppered, pinRecord.salt, 32).toString("hex");
  return safeEqualHex(computed, pinRecord.hash);
}

function base64url(str) {
  return Buffer.from(str, "utf8").toString("base64url");
}

function signHmac(data) {
  return crypto.createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
}

export function createSessionToken(sessionVersion = 1) {
  const payload = {
    role: "hrd",
    ver: Number(sessionVersion || 1),
    jti: crypto.randomBytes(12).toString("hex"),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  };
  const encoded = base64url(JSON.stringify(payload));
  const sig = signHmac(encoded);
  return `${encoded}.${sig}`;
}

export function parseCookies(request) {
  const header = request.headers.get("cookie") || "";
  const out = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  });
  return out;
}

export function makeSessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  const isProd = process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "production";
  const secure = isProd ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie() {
  return makeSessionCookie("", 0);
}

export function verifySessionTokenLocal(token) {
  try {
    if (!token || !token.includes(".")) return null;
    const [encoded, sig] = token.split(".");
    if (!encoded || !sig) return null;
    const expectedSig = signHmac(encoded);
    if (!safeEqualHex(sig, expectedSig)) return null;
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (payload.role !== "hrd") return null;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

export async function requireHrdSession(request) {
  try {
    const cookies = parseCookies(request);
    const token = cookies[COOKIE_NAME];
    const payload = verifySessionTokenLocal(token);
    if (!payload) {
      return { ok: false, response: jsonRes({ ok: false, error: "Sesi HRD tidak valid atau sudah berakhir. Silakan login kembali." }, 401) };
    }

    const verRes = await callAppsScript("auth.getSessionVersion", {}, { ipHash: getIpHash(request) });
    if (!verRes.ok) {
      return { ok: false, response: jsonRes({ ok: false, error: verRes.error || "Gagal memverifikasi sesi." }, verRes.statusCode || 502) };
    }

    if (Number(payload.ver || 1) !== Number(verRes.sessionVersion || 1)) {
      return {
        ok: false,
        response: jsonRes(
          { ok: false, error: "Sesi sudah dicabut karena PIN telah diubah. Silakan login ulang." },
          401,
          { "Set-Cookie": clearSessionCookie() }
        )
      };
    }

    return { ok: true, session: payload, ipHash: getIpHash(request) };
  } catch (err) {
    return {
      ok: false,
      response: jsonRes({ ok: false, error: err && err.message ? err.message : "Kesalahan autentikasi server." }, 500)
    };
  }
}
