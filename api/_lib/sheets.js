/**
 * Helper server-to-server Vercel -> Google Apps Script Web App
 * URL & secret hanya dibaca dari environment variable Vercel (tidak pernah ke browser).
 */
export function jsonRes(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      ...extraHeaders
    }
  });
}

export async function callAppsScript(action, payload = {}, opts = {}) {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;

  if (!url || !secret) {
    return {
      ok: false,
      statusCode: 500,
      error: "Environment variable APPS_SCRIPT_URL / APPS_SCRIPT_SECRET belum dikonfigurasi di Vercel."
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 28000);

  try {
    const res = await fetch(url, {
      method: "POST",
      redirect: "follow",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({
        secret,
        action,
        payload,
        ipHash: opts.ipHash || ""
      }),
      signal: controller.signal
    });

    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      return {
        ok: false,
        statusCode: 502,
        error: "Respons dari Google Apps Script bukan JSON valid. Pastikan deploy Web App 'Anyone' dan URL benar."
      };
    }

    const statusCode = parsed.statusCode || res.status || (parsed.ok ? 200 : 500);
    return { ...parsed, statusCode };
  } catch (err) {
    const isAbort = err && err.name === "AbortError";
    return {
      ok: false,
      statusCode: isAbort ? 504 : 502,
      error: isAbort
        ? "Koneksi ke Google Sheets melebihi batas waktu (timeout). Silakan coba lagi."
        : "Gagal menghubungi server Google Sheets: " + (err && err.message ? err.message : String(err))
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function readJsonBody(request) {
  try {
    return await request.json();
  } catch (_) {
    return null;
  }
}
