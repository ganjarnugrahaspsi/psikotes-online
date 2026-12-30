import { callAppsScript, jsonRes } from "../_lib/sheets.js";

export async function GET() {
  const result = await callAppsScript("public.getConfig", {});
  if (!result.ok) {
    return jsonRes({ ok: false, error: result.error }, result.statusCode || 502);
  }
  return jsonRes({ ok: true, config: result.config }, 200);
}
