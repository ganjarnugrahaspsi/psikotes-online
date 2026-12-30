/**
 * Google Apps Script Web App — Backend Database Google Sheets
 * Aplikasi Psikotes Online Terpadu (DISC, PAPI Kostick, CFIT)
 *
 * SETUP SCRIPT PROPERTIES (Project Settings -> Script Properties):
 * - APP_SECRET         : Secret acak panjang (sama persis dengan APPS_SCRIPT_SECRET di Vercel)
 * - SPREADSHEET_ID     : (Opsional) ID Google Sheet jika script standalone. Kosongkan jika bound ke Sheet.
 * - BOOTSTRAP_HRD_PIN  : (Opsional, hanya saat menjalankan setup()) PIN awal HRD untuk di-hash ke Settings.
 *                        Hapus property ini setelah setup() selesai!
 *
 * DEPLOY WEB APP:
 * - Execute as: Me
 * - Who has access: Anyone
 */

const SHEETS = {
  INVITATIONS: {
    name: "Invitations",
    headers: [
      "id",
      "code",
      "testType",
      "candidateId",
      "candidateName",
      "candidateEmail",
      "position",
      "durationMinutes",
      "showResultToCandidate",
      "status",
      "completedTestsJson",
      "usedAt",
      "expiresAt",
      "createdAt",
      "updatedAt"
    ]
  },
  CANDIDATES: {
    name: "Candidates",
    headers: ["id", "name", "email", "phone", "position", "education", "createdAt", "updatedAt"]
  },
  RESULTS: {
    name: "Results",
    headers: [
      "id",
      "submissionId",
      "inviteId",
      "inviteCode",
      "candidateId",
      "candidateName",
      "candidateEmail",
      "candidatePhone",
      "position",
      "education",
      "companyName",
      "testType",
      "summaryLabel",
      "primaryScore",
      "durationSeconds",
      "tabSwitches",
      "completedAt",
      "answersJson",
      "scoreDataJson",
      "createdAt",
      "updatedAt"
    ]
  },
  EVALUATIONS: {
    name: "Evaluations",
    headers: ["id", "resultId", "hrStatus", "hrNotes", "reviewedBy", "createdAt", "updatedAt"]
  },
  SETTINGS: {
    name: "Settings",
    headers: ["id", "key", "value", "isSecret", "createdAt", "updatedAt"]
  },
  AUDIT_LOG: {
    name: "AuditLog",
    headers: [
      "id",
      "timestamp",
      "actor",
      "action",
      "entityType",
      "entityId",
      "detailJson",
      "ipHash",
      "createdAt",
      "updatedAt"
    ]
  }
};

const VALID_TEST_TYPES = ["DISC", "PAPI", "CFIT", "BOTH", "ALL"];
const VALID_RESULT_TYPES = ["DISC", "PAPI", "CFIT"];
const VALID_INVITE_STATUSES = ["Menunggu", "Berjalan", "Selesai", "Dibatalkan"];
const VALID_HR_STATUSES = ["Baru", "Shortlist", "Interview", "Diterima", "Ditolak"];
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_SECONDS = 15 * 60; // 15 menit

function nowIso() {
  return new Date().toISOString();
}

function genId(prefix) {
  const rand = Utilities.getUuid().replace(/-/g, "").slice(0, 12);
  return prefix + "_" + Date.now().toString(36) + "_" + rand;
}

function genInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const uuidBytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + "|" + Date.now() + "|" + Math.random()
  );
  let out = "";
  for (let i = 0; i < 16; i++) {
    const b = (uuidBytes[i % uuidBytes.length] + 256) % 256;
    out += alphabet[b % alphabet.length];
  }
  return out;
}

function getSpreadsheet() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("SPREADSHEET_ID");
  if (id) return SpreadsheetApp.openById(id.trim());
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error("Spreadsheet tidak ditemukan. Bind script ke Google Sheet atau set SPREADSHEET_ID di Script Properties.");
  }
  return active;
}

/**
 * Cegah Formula Injection pada Google Sheets / Excel.
 * String yang diawali = + - @ \t \r diberi awalan tanda petik tunggal.
 */
function sanitizeCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  const s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function unsanitizeString(value) {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") return String(value);
  if (value.startsWith("'") && value.length > 1 && /^[=+\-@\t\r]/.test(value.slice(1))) {
    return value.slice(1);
  }
  return value;
}

function safeParseJson(raw, fallback) {
  try {
    if (!raw) return fallback;
    if (typeof raw === "object") return raw;
    return JSON.parse(String(raw));
  } catch (_) {
    return fallback;
  }
}

function constantTimeEquals(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function jsonResponse(obj, statusCode) {
  const payload = Object.assign({ ok: statusCode ? statusCode < 400 : true, statusCode: statusCode || 200 }, obj);
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet(ss, def) {
  let sheet = ss.getSheetByName(def.name);
  if (!sheet) {
    sheet = ss.insertSheet(def.name);
  }
  const existingHeaders =
    sheet.getLastRow() >= 1
      ? sheet.getRange(1, 1, 1, Math.max(def.headers.length, sheet.getLastColumn())).getValues()[0]
      : [];
  const needsHeader = existingHeaders.length < def.headers.length || String(existingHeaders[0] || "") !== "id";
  if (needsHeader) {
    sheet.getRange(1, 1, 1, def.headers.length).setValues([def.headers]);
    sheet.setFrozenRows(1);
    const hdrRange = sheet.getRange(1, 1, 1, def.headers.length);
    hdrRange.setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
  }
  return sheet;
}

function readTable(ss, def) {
  const sheet = getOrCreateSheet(ss, def);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { sheet: sheet, headers: def.headers, rows: [] };
  const headers = def.headers;
  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  const rows = [];
  for (let i = 0; i < values.length; i++) {
    const rawRow = values[i];
    if (!rawRow[0]) continue;
    const obj = { _rowIndex: i + 2 };
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = rawRow[c];
    }
    rows.push(obj);
  }
  return { sheet: sheet, headers: headers, rows: rows };
}

function appendRowObj(sheet, headers, obj) {
  const row = headers.map((h) => sanitizeCell(obj[h]));
  sheet.appendRow(row);
  return obj;
}

function updateRowObjByIndex(sheet, headers, rowIndex, obj) {
  const row = headers.map((h) => sanitizeCell(obj[h]));
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([row]);
  return obj;
}

function findRowById(table, id) {
  const target = String(id || "").trim();
  if (!target) return null;
  for (let i = 0; i < table.rows.length; i++) {
    if (String(table.rows[i].id) === target) return table.rows[i];
  }
  return null;
}

function writeAudit(ss, actor, action, entityType, entityId, detail, ipHash) {
  const table = readTable(ss, SHEETS.AUDIT_LOG);
  const ts = nowIso();
  appendRowObj(table.sheet, table.headers, {
    id: genId("log"),
    timestamp: ts,
    actor: actor || "system",
    action: action || "UNKNOWN",
    entityType: entityType || "",
    entityId: entityId || "",
    detailJson: JSON.stringify(detail || {}),
    ipHash: ipHash || "",
    createdAt: ts,
    updatedAt: ts
  });
}

function getSettingsMap(ss) {
  const table = readTable(ss, SHEETS.SETTINGS);
  const map = {};
  table.rows.forEach((r) => {
    map[String(r.key)] = r;
  });
  return { table: table, map: map };
}

function upsertSetting(ss, key, value, isSecret) {
  const { table, map } = getSettingsMap(ss);
  const ts = nowIso();
  const existing = map[key];
  const valStr = typeof value === "boolean" ? (value ? "true" : "false") : String(value ?? "");
  if (existing) {
    existing.value = valStr;
    existing.isSecret = Boolean(isSecret);
    existing.updatedAt = ts;
    updateRowObjByIndex(table.sheet, table.headers, existing._rowIndex, existing);
    return existing;
  }
  const obj = {
    id: genId("set"),
    key: key,
    value: valStr,
    isSecret: Boolean(isSecret),
    createdAt: ts,
    updatedAt: ts
  };
  appendRowObj(table.sheet, table.headers, obj);
  return obj;
}

function getPublicSettings(ss) {
  const { map } = getSettingsMap(ss);
  const val = (k, def) => (map[k] ? unsanitizeString(map[k].value) : def);
  const updatedAtMax = Object.keys(map)
    .filter((k) => !String(map[k].isSecret).toLowerCase().includes("true"))
    .map((k) => String(map[k].updatedAt || ""))
    .sort()
    .pop();

  return {
    companyName: val("companyName", "Perusahaan"),
    defaultDurationMinutes: Number(val("defaultDurationMinutes", "15")),
    defaultPapiDurationMinutes: Number(val("defaultPapiDurationMinutes", "25")),
    defaultShowResultToCandidate: val("defaultShowResultToCandidate", "true") !== "false",
    allowOpenAccess: val("allowOpenAccess", "true") !== "false",
    updatedAt: updatedAtMax || nowIso()
  };
}

function hashPinWithSaltAppsScript(pin, salt, iterations) {
  let acc = String(salt) + ":" + String(pin);
  const iters = Math.max(1000, Math.min(5000, Number(iterations || 2000)));
  for (let i = 0; i < iters; i++) {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, acc + ":" + i, Utilities.Charset.UTF_8);
    acc = bytes.map((b) => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
  }
  return acc;
}

/**
 * Jalankan fungsi ini SEKALI secara manual di editor Apps Script untuk membuat
 * ke-6 sheet beserta header dan pengaturan default.
 */
function setup() {
  const ss = getSpreadsheet();
  Object.keys(SHEETS).forEach((k) => getOrCreateSheet(ss, SHEETS[k]));

  const { map } = getSettingsMap(ss);
  if (!map["companyName"]) upsertSetting(ss, "companyName", "PT Nusantara Sejahtera", false);
  if (!map["defaultDurationMinutes"]) upsertSetting(ss, "defaultDurationMinutes", "15", false);
  if (!map["defaultPapiDurationMinutes"]) upsertSetting(ss, "defaultPapiDurationMinutes", "25", false);
  if (!map["defaultShowResultToCandidate"]) upsertSetting(ss, "defaultShowResultToCandidate", "true", false);
  if (!map["allowOpenAccess"]) upsertSetting(ss, "allowOpenAccess", "true", false);
  if (!map["sessionVersion"]) upsertSetting(ss, "sessionVersion", "1", true);

  const props = PropertiesService.getScriptProperties();
  const bootstrapPin = props.getProperty("BOOTSTRAP_HRD_PIN");
  if (bootstrapPin && !map["hrPinHash"]) {
    const salt = Utilities.getUuid().replace(/-/g, "");
    const hash = hashPinWithSaltAppsScript(bootstrapPin, salt, 2000);
    upsertSetting(ss, "hrPinHash", hash, true);
    upsertSetting(ss, "hrPinSalt", salt, true);
    upsertSetting(ss, "hrPinAlgo", "gas-sha256-iter", true);
    upsertSetting(ss, "hrPinIterations", "2000", true);
    props.deleteProperty("BOOTSTRAP_HRD_PIN");
    writeAudit(ss, "system", "PIN_BOOTSTRAP", "Settings", "hrPinHash", { note: "PIN awal di-hash dari Script Properties" }, "");
  }

  writeAudit(ss, "system", "SETUP", "Spreadsheet", ss.getId(), { sheets: Object.keys(SHEETS).map((k) => SHEETS[k].name) }, "");
  Logger.log("Setup selesai pada Spreadsheet: " + ss.getName());
}

/**
 * Tolak semua request GET langsung ke Web App.
 */
function doGet() {
  return jsonResponse({ ok: false, error: "Method not allowed. Gunakan POST dari backend Vercel." }, 403);
}

function formatInvitationOut(r) {
  return {
    id: String(r.id),
    code: String(r.code),
    testType: String(r.testType || "DISC"),
    candidateId: String(r.candidateId || ""),
    candidateName: unsanitizeString(r.candidateName),
    candidateEmail: unsanitizeString(r.candidateEmail),
    position: unsanitizeString(r.position),
    durationMinutes: Number(r.durationMinutes || 0),
    showResultToCandidate: String(r.showResultToCandidate).toLowerCase() !== "false",
    status: String(r.status || "Menunggu"),
    completedTests: safeParseJson(r.completedTestsJson, []),
    usedAt: r.usedAt ? String(r.usedAt) : "",
    expiresAt: r.expiresAt ? String(r.expiresAt) : "",
    createdAt: String(r.createdAt || ""),
    updatedAt: String(r.updatedAt || "")
  };
}

function expectedTestsForPackage(testType) {
  if (testType === "BOTH") return ["DISC", "PAPI"];
  if (testType === "ALL") return ["DISC", "PAPI", "CFIT"];
  return [testType];
}

function upsertCandidate(ss, info) {
  const table = readTable(ss, SHEETS.CANDIDATES);
  const emailNorm = String(info.email || "").trim().toLowerCase();
  const nameClean = String(info.name || "").trim();
  const ts = nowIso();

  let found = null;
  if (emailNorm) {
    found = table.rows.find((r) => String(r.email || "").trim().toLowerCase() === emailNorm);
  }
  if (found) {
    found.name = nameClean || unsanitizeString(found.name);
    found.phone = String(info.phone || unsanitizeString(found.phone) || "").trim();
    found.position = String(info.position || unsanitizeString(found.position) || "").trim();
    found.education = String(info.education || unsanitizeString(found.education) || "").trim();
    found.updatedAt = ts;
    updateRowObjByIndex(table.sheet, table.headers, found._rowIndex, found);
    return found;
  }

  const obj = {
    id: genId("cand"),
    name: nameClean,
    email: emailNorm,
    phone: String(info.phone || "").trim(),
    position: String(info.position || "").trim(),
    education: String(info.education || "").trim(),
    createdAt: ts,
    updatedAt: ts
  };
  appendRowObj(table.sheet, table.headers, obj);
  return obj;
}

function buildResultSummary(testType, scoreData) {
  if (!scoreData) return { summaryLabel: "-", primaryScore: "" };
  if (testType === "PAPI") {
    return {
      summaryLabel: scoreData.synthesis && scoreData.synthesis.summaryBadge ? scoreData.synthesis.summaryBadge : "PAPI",
      primaryScore: scoreData.synthesis && scoreData.synthesis.headline ? scoreData.synthesis.headline : ""
    };
  }
  if (testType === "CFIT") {
    return {
      summaryLabel: "IQ " + (scoreData.iq ?? "") + " (" + (scoreData.rawTotal ?? 0) + "/50)",
      primaryScore: String(scoreData.iq ?? "")
    };
  }
  return {
    summaryLabel:
      scoreData.patterns && scoreData.patterns.change ? scoreData.patterns.change.displayCode : "DISC",
    primaryScore: scoreData.profile && scoreData.profile.title ? scoreData.profile.title : ""
  };
}

function formatResultOut(r, evalRow) {
  const evalObj = evalRow
    ? {
        id: String(evalRow.id),
        hrStatus: String(evalRow.hrStatus || "Baru"),
        hrNotes: unsanitizeString(evalRow.hrNotes || ""),
        reviewedBy: unsanitizeString(evalRow.reviewedBy || ""),
        updatedAt: String(evalRow.updatedAt || "")
      }
    : { id: "", hrStatus: "Baru", hrNotes: "", reviewedBy: "", updatedAt: "" };

  return {
    id: String(r.id),
    submissionId: String(r.submissionId || ""),
    inviteId: String(r.inviteId || ""),
    inviteCode: String(r.inviteCode || ""),
    candidateId: String(r.candidateId || ""),
    candidateName: unsanitizeString(r.candidateName),
    candidateEmail: unsanitizeString(r.candidateEmail),
    candidatePhone: unsanitizeString(r.candidatePhone),
    position: unsanitizeString(r.position),
    education: unsanitizeString(r.education),
    companyName: unsanitizeString(r.companyName),
    testType: String(r.testType || "DISC"),
    summaryLabel: unsanitizeString(r.summaryLabel),
    primaryScore: unsanitizeString(r.primaryScore),
    durationSeconds: Number(r.durationSeconds || 0),
    tabSwitches: Number(r.tabSwitches || 0),
    completedAt: String(r.completedAt || ""),
    answers: safeParseJson(r.answersJson, null),
    scoreData: safeParseJson(r.scoreDataJson, null),
    hrStatus: evalObj.hrStatus,
    hrNotes: evalObj.hrNotes,
    evaluationId: evalObj.id,
    evaluationUpdatedAt: evalObj.updatedAt,
    createdAt: String(r.createdAt || ""),
    updatedAt: String(r.updatedAt || "")
  };
}

function getRateLimitKey(ipHash) {
  return "login_fail_" + String(ipHash || "global").slice(0, 32);
}

function checkLoginRateLimit(ipHash) {
  const cache = CacheService.getScriptCache();
  const raw = cache.get(getRateLimitKey(ipHash));
  if (!raw) return { blocked: false, count: 0 };
  const data = safeParseJson(raw, { count: 0, lockedUntil: 0 });
  if (data.lockedUntil && Date.now() < data.lockedUntil) {
    return { blocked: true, count: data.count, retryAfterSeconds: Math.ceil((data.lockedUntil - Date.now()) / 1000) };
  }
  return { blocked: false, count: data.count || 0 };
}

function recordLoginFailure(ipHash) {
  const cache = CacheService.getScriptCache();
  const key = getRateLimitKey(ipHash);
  const raw = cache.get(key);
  const data = raw ? safeParseJson(raw, { count: 0, lockedUntil: 0 }) : { count: 0, lockedUntil: 0 };
  data.count = (data.count || 0) + 1;
  if (data.count >= LOGIN_MAX_ATTEMPTS) {
    data.lockedUntil = Date.now() + LOGIN_WINDOW_SECONDS * 1000;
  }
  cache.put(key, JSON.stringify(data), LOGIN_WINDOW_SECONDS);
  return data;
}

function clearLoginFailures(ipHash) {
  CacheService.getScriptCache().remove(getRateLimitKey(ipHash));
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty("APP_SECRET");
    if (!expectedSecret) {
      return jsonResponse({ ok: false, error: "Server belum dikonfigurasi (APP_SECRET kosong)." }, 500);
    }

    const body = safeParseJson(e && e.postData ? e.postData.contents : "", null);
    if (!body || typeof body !== "object") {
      return jsonResponse({ ok: false, error: "Request body harus JSON valid." }, 400);
    }

    if (!constantTimeEquals(body.secret, expectedSecret)) {
      return jsonResponse({ ok: false, error: "Unauthorized: secret tidak valid." }, 401);
    }

    const action = String(body.action || "");
    const payload = body.payload || {};
    const ipHash = String(body.ipHash || "");
    const ss = getSpreadsheet();

    // Operasi baca cepat (tanpa lock panjang)
    if (action === "public.getConfig") {
      return jsonResponse({ ok: true, config: getPublicSettings(ss) }, 200);
    }

    if (action === "auth.getPinRecord") {
      const rl = checkLoginRateLimit(ipHash);
      if (rl.blocked) {
        return jsonResponse({ ok: false, error: "Terlalu banyak percobaan gagal.", retryAfterSeconds: rl.retryAfterSeconds }, 429);
      }
      const { map } = getSettingsMap(ss);
      return jsonResponse(
        {
          ok: true,
          pin: {
            hash: map["hrPinHash"] ? String(map["hrPinHash"].value) : "",
            salt: map["hrPinSalt"] ? String(map["hrPinSalt"].value) : "",
            algo: map["hrPinAlgo"] ? String(map["hrPinAlgo"].value) : "",
            iterations: map["hrPinIterations"] ? Number(map["hrPinIterations"].value) : 0,
            sessionVersion: map["sessionVersion"] ? Number(map["sessionVersion"].value) : 1
          }
        },
        200
      );
    }

    if (action === "auth.getSessionVersion") {
      const { map } = getSettingsMap(ss);
      return jsonResponse(
        { ok: true, sessionVersion: map["sessionVersion"] ? Number(map["sessionVersion"].value) : 1 },
        200
      );
    }

    if (action === "invite.resolve") {
      const code = String(payload.code || "").trim().toUpperCase();
      if (!code) return jsonResponse({ ok: false, error: "Kode undangan wajib diisi." }, 400);
      const invTable = readTable(ss, SHEETS.INVITATIONS);
      const row = invTable.rows.find((r) => String(r.code || "").toUpperCase() === code);
      if (!row) return jsonResponse({ ok: false, error: "Kode undangan tidak ditemukan." }, 404);
      const inv = formatInvitationOut(row);
      if (inv.status === "Dibatalkan") {
        return jsonResponse({ ok: false, error: "Undangan ini telah dibatalkan oleh HRD." }, 403);
      }
      if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) {
        return jsonResponse({ ok: false, error: "Kode undangan sudah kedaluwarsa." }, 403);
      }
      const needed = expectedTestsForPackage(inv.testType);
      const remaining = needed.filter((t) => !inv.completedTests.includes(t));
      if (inv.status === "Selesai" || remaining.length === 0) {
        return jsonResponse({ ok: false, error: "Kode undangan ini sudah pernah digunakan." }, 409);
      }
      const pub = getPublicSettings(ss);
      return jsonResponse(
        {
          ok: true,
          invite: {
            id: inv.id,
            code: inv.code,
            testType: inv.testType,
            candidateName: inv.candidateName,
            candidateEmail: inv.candidateEmail,
            position: inv.position,
            companyName: pub.companyName,
            durationMinutes: inv.durationMinutes,
            showResultToCandidate: inv.showResultToCandidate,
            completedTests: inv.completedTests,
            remainingTests: remaining
          }
        },
        200
      );
    }

    if (action === "hrd.bootstrap") {
      const invTable = readTable(ss, SHEETS.INVITATIONS);
      const resTable = readTable(ss, SHEETS.RESULTS);
      const evalTable = readTable(ss, SHEETS.EVALUATIONS);
      const evalByResultId = {};
      evalTable.rows.forEach((ev) => {
        evalByResultId[String(ev.resultId)] = ev;
      });

      const invitations = invTable.rows
        .map(formatInvitationOut)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      const results = resTable.rows
        .map((r) => formatResultOut(r, evalByResultId[String(r.id)]))
        .sort((a, b) => String(b.completedAt || b.createdAt).localeCompare(String(a.completedAt || a.createdAt)));

      return jsonResponse(
        {
          ok: true,
          invitations: invitations,
          results: results,
          settings: getPublicSettings(ss)
        },
        200
      );
    }

    // Semua operasi tulis di bawah LockService
    const lock = LockService.getScriptLock();
    const locked = lock.tryLock(25000);
    if (!locked) {
      return jsonResponse({ ok: false, error: "Server sedang sibuk memproses data lain. Coba beberapa detik lagi." }, 503);
    }

    try {
      if (action === "auth.recordFailure") {
        const st = recordLoginFailure(ipHash);
        writeAudit(ss, "anonymous", "LOGIN_FAIL", "Auth", "", { count: st.count }, ipHash);
        return jsonResponse({ ok: true, state: st }, 200);
      }

      if (action === "auth.recordSuccess") {
        clearLoginFailures(ipHash);
        writeAudit(ss, "hrd", "LOGIN_OK", "Auth", "", {}, ipHash);
        return jsonResponse({ ok: true }, 200);
      }

      if (action === "auth.initPinIfEmpty") {
        const { map } = getSettingsMap(ss);
        if (map["hrPinHash"] && String(map["hrPinHash"].value)) {
          return jsonResponse({ ok: false, error: "PIN sudah diinisialisasi." }, 409);
        }
        upsertSetting(ss, "hrPinHash", String(payload.hash), true);
        upsertSetting(ss, "hrPinSalt", String(payload.salt), true);
        upsertSetting(ss, "hrPinAlgo", String(payload.algo || "node-scrypt"), true);
        upsertSetting(ss, "hrPinIterations", String(payload.iterations || 0), true);
        if (!map["sessionVersion"]) upsertSetting(ss, "sessionVersion", "1", true);
        writeAudit(ss, "system", "PIN_INIT", "Settings", "hrPinHash", {}, ipHash);
        return jsonResponse({ ok: true }, 200);
      }

      if (action === "invite.create") {
        const testType = String(payload.testType || "DISC").toUpperCase();
        if (!VALID_TEST_TYPES.includes(testType)) {
          return jsonResponse({ ok: false, error: "Jenis tes tidak valid." }, 400);
        }
        const candName = String(payload.candidateName || "").trim();
        const position = String(payload.position || "").trim();
        if (!candName || !position) {
          return jsonResponse({ ok: false, error: "Nama kandidat dan posisi wajib diisi." }, 400);
        }

        const cand = upsertCandidate(ss, {
          name: candName,
          email: payload.candidateEmail || "",
          position: position
        });

        const invTable = readTable(ss, SHEETS.INVITATIONS);
        let code = genInviteCode();
        while (invTable.rows.some((r) => String(r.code) === code)) {
          code = genInviteCode();
        }
        const ts = nowIso();
        const pub = getPublicSettings(ss);
        const defaultDur =
          testType === "PAPI"
            ? pub.defaultPapiDurationMinutes
            : testType === "CFIT"
              ? 13
              : pub.defaultDurationMinutes;

        const obj = {
          id: genId("inv"),
          code: code,
          testType: testType,
          candidateId: cand.id,
          candidateName: candName,
          candidateEmail: String(payload.candidateEmail || "").trim(),
          position: position,
          durationMinutes: Math.max(0, Number(payload.durationMinutes ?? defaultDur)),
          showResultToCandidate:
            payload.showResultToCandidate !== undefined
              ? Boolean(payload.showResultToCandidate)
              : pub.defaultShowResultToCandidate,
          status: "Menunggu",
          completedTestsJson: "[]",
          usedAt: "",
          expiresAt: String(payload.expiresAt || ""),
          createdAt: ts,
          updatedAt: ts
        };
        appendRowObj(invTable.sheet, invTable.headers, obj);
        writeAudit(ss, "hrd", "INVITE_CREATE", "Invitations", obj.id, { code: obj.code, testType: obj.testType }, ipHash);
        return jsonResponse({ ok: true, invitation: formatInvitationOut(obj) }, 201);
      }

      if (action === "invite.update") {
        const invTable = readTable(ss, SHEETS.INVITATIONS);
        const row = findRowById(invTable, payload.id);
        if (!row) return jsonResponse({ ok: false, error: "Undangan tidak ditemukan." }, 404);
        if (payload.expectedUpdatedAt && String(row.updatedAt) !== String(payload.expectedUpdatedAt)) {
          return jsonResponse(
            {
              ok: false,
              error: "Data undangan telah diubah di perangkat lain. Muat ulang data terbaru.",
              latest: formatInvitationOut(row)
            },
            409
          );
        }

        const nextType = payload.testType ? String(payload.testType).toUpperCase() : String(row.testType);
        if (!VALID_TEST_TYPES.includes(nextType)) {
          return jsonResponse({ ok: false, error: "Jenis tes tidak valid." }, 400);
        }
        const nextStatus = payload.status ? String(payload.status) : String(row.status);
        if (!VALID_INVITE_STATUSES.includes(nextStatus)) {
          return jsonResponse({ ok: false, error: "Status undangan tidak valid." }, 400);
        }

        row.testType = nextType;
        if (payload.candidateName !== undefined) row.candidateName = String(payload.candidateName).trim();
        if (payload.candidateEmail !== undefined) row.candidateEmail = String(payload.candidateEmail).trim();
        if (payload.position !== undefined) row.position = String(payload.position).trim();
        if (payload.durationMinutes !== undefined) row.durationMinutes = Math.max(0, Number(payload.durationMinutes));
        if (payload.showResultToCandidate !== undefined) row.showResultToCandidate = Boolean(payload.showResultToCandidate);
        row.status = nextStatus;
        row.expiresAt = payload.expiresAt !== undefined ? String(payload.expiresAt || "") : row.expiresAt;
        row.updatedAt = nowIso();

        updateRowObjByIndex(invTable.sheet, invTable.headers, row._rowIndex, row);
        writeAudit(ss, "hrd", "INVITE_UPDATE", "Invitations", row.id, { status: row.status, testType: row.testType }, ipHash);
        return jsonResponse({ ok: true, invitation: formatInvitationOut(row) }, 200);
      }

      if (action === "invite.delete") {
        const invTable = readTable(ss, SHEETS.INVITATIONS);
        const row = findRowById(invTable, payload.id);
        if (!row) return jsonResponse({ ok: false, error: "Undangan tidak ditemukan." }, 404);
        invTable.sheet.deleteRow(row._rowIndex);
        writeAudit(ss, "hrd", "INVITE_DELETE", "Invitations", String(row.id), { code: String(row.code) }, ipHash);
        return jsonResponse({ ok: true, deletedId: String(row.id) }, 200);
      }

      if (action === "result.submit") {
        const testType = String(payload.testType || "DISC").toUpperCase();
        if (!VALID_RESULT_TYPES.includes(testType)) {
          return jsonResponse({ ok: false, error: "Jenis tes tidak valid." }, 400);
        }
        const submissionId = String(payload.submissionId || "").trim();
        if (!submissionId) {
          return jsonResponse({ ok: false, error: "submissionId wajib disertakan." }, 400);
        }

        const resTable = readTable(ss, SHEETS.RESULTS);
        const evalTable = readTable(ss, SHEETS.EVALUATIONS);

        // Idempotensi: jika submissionId sudah ada, kembalikan record lama tanpa duplikat
        const dup = resTable.rows.find((r) => String(r.submissionId) === submissionId);
        if (dup) {
          const ev = evalTable.rows.find((x) => String(x.resultId) === String(dup.id));
          return jsonResponse({ ok: true, duplicate: true, result: formatResultOut(dup, ev) }, 200);
        }

        const pub = getPublicSettings(ss);
        const invCode = String(payload.inviteCode || "").trim().toUpperCase();
        let invRow = null;
        let invTable = null;

        if (invCode) {
          invTable = readTable(ss, SHEETS.INVITATIONS);
          invRow = invTable.rows.find((r) => String(r.code || "").toUpperCase() === invCode);
          if (!invRow) {
            return jsonResponse({ ok: false, error: "Kode undangan tidak ditemukan." }, 404);
          }
          if (String(invRow.status) === "Dibatalkan") {
            return jsonResponse({ ok: false, error: "Undangan ini sudah dibatalkan." }, 403);
          }
          if (invRow.expiresAt && new Date(String(invRow.expiresAt)).getTime() < Date.now()) {
            return jsonResponse({ ok: false, error: "Undangan ini sudah kedaluwarsa." }, 403);
          }
          const completed = safeParseJson(invRow.completedTestsJson, []);
          const allowed = expectedTestsForPackage(String(invRow.testType));
          if (!allowed.includes(testType)) {
            return jsonResponse({ ok: false, error: "Jenis tes tidak sesuai dengan undangan." }, 400);
          }
          if (completed.includes(testType)) {
            return jsonResponse({ ok: false, error: "Tes " + testType + " untuk kode undangan ini sudah pernah dikirim." }, 409);
          }
        } else if (!pub.allowOpenAccess && payload.actor !== "hrd") {
          return jsonResponse({ ok: false, error: "Portal memerlukan kode undangan resmi dari HRD." }, 403);
        }

        const candName = String(payload.candidateName || (invRow ? unsanitizeString(invRow.candidateName) : "")).trim();
        const candPos = String(payload.position || (invRow ? unsanitizeString(invRow.position) : "")).trim();
        if (!candName || !candPos) {
          return jsonResponse({ ok: false, error: "Nama kandidat dan posisi wajib diisi." }, 400);
        }

        const candEmail = String(payload.candidateEmail || (invRow ? unsanitizeString(invRow.candidateEmail) : "")).trim();
        const cand = upsertCandidate(ss, {
          name: candName,
          email: candEmail,
          phone: payload.candidatePhone || "",
          position: candPos,
          education: payload.education || ""
        });

        const ts = nowIso();
        const sum = buildResultSummary(testType, payload.scoreData);
        const resultObj = {
          id: payload.id ? String(payload.id) : genId("res"),
          submissionId: submissionId,
          inviteId: invRow ? String(invRow.id) : "",
          inviteCode: invRow ? String(invRow.code) : "",
          candidateId: String(cand.id),
          candidateName: candName,
          candidateEmail: candEmail,
          candidatePhone: String(payload.candidatePhone || "").trim(),
          position: candPos,
          education: String(payload.education || "").trim(),
          companyName: pub.companyName,
          testType: testType,
          summaryLabel: sum.summaryLabel,
          primaryScore: sum.primaryScore,
          durationSeconds: Math.max(0, Number(payload.durationSeconds || 0)),
          tabSwitches: Math.max(0, Number(payload.tabSwitches || 0)),
          completedAt: String(payload.completedAt || ts),
          answersJson: JSON.stringify(payload.answers || null),
          scoreDataJson: JSON.stringify(payload.scoreData || null),
          createdAt: ts,
          updatedAt: ts
        };
        appendRowObj(resTable.sheet, resTable.headers, resultObj);

        const evalObj = {
          id: genId("eval"),
          resultId: resultObj.id,
          hrStatus: VALID_HR_STATUSES.includes(payload.hrStatus) ? payload.hrStatus : "Baru",
          hrNotes: String(payload.hrNotes || "").trim(),
          reviewedBy: "",
          createdAt: ts,
          updatedAt: ts
        };
        appendRowObj(evalTable.sheet, evalTable.headers, evalObj);

        if (invRow && invTable) {
          const completed = safeParseJson(invRow.completedTestsJson, []);
          if (!completed.includes(testType)) completed.push(testType);
          const needed = expectedTestsForPackage(String(invRow.testType));
          const allDone = needed.every((t) => completed.includes(t));
          invRow.completedTestsJson = JSON.stringify(completed);
          invRow.status = allDone ? "Selesai" : "Berjalan";
          if (allDone) invRow.usedAt = ts;
          invRow.updatedAt = ts;
          updateRowObjByIndex(invTable.sheet, invTable.headers, invRow._rowIndex, invRow);
        }

        writeAudit(
          ss,
          payload.actor || "candidate",
          "RESULT_SUBMIT",
          "Results",
          resultObj.id,
          { testType: testType, inviteCode: resultObj.inviteCode, submissionId: submissionId },
          ipHash
        );

        return jsonResponse({ ok: true, duplicate: false, result: formatResultOut(resultObj, evalObj) }, 201);
      }

      if (action === "evaluation.upsert") {
        const resultId = String(payload.resultId || "").trim();
        if (!resultId) return jsonResponse({ ok: false, error: "resultId wajib diisi." }, 400);
        const hrStatus = String(payload.hrStatus || "Baru");
        if (!VALID_HR_STATUSES.includes(hrStatus)) {
          return jsonResponse({ ok: false, error: "Status rekrutmen tidak valid." }, 400);
        }

        const evalTable = readTable(ss, SHEETS.EVALUATIONS);
        const existing = evalTable.rows.find((r) => String(r.resultId) === resultId);
        const ts = nowIso();

        if (existing) {
          if (payload.expectedUpdatedAt && String(existing.updatedAt) !== String(payload.expectedUpdatedAt)) {
            return jsonResponse(
              { ok: false, error: "Evaluasi telah diubah di perangkat lain. Muat ulang data terbaru." },
              409
            );
          }
          existing.hrStatus = hrStatus;
          existing.hrNotes = String(payload.hrNotes ?? unsanitizeString(existing.hrNotes)).trim();
          existing.reviewedBy = String(payload.reviewedBy || "hrd");
          existing.updatedAt = ts;
          updateRowObjByIndex(evalTable.sheet, evalTable.headers, existing._rowIndex, existing);
          writeAudit(ss, "hrd", "EVAL_UPDATE", "Evaluations", String(existing.id), { resultId: resultId, hrStatus: hrStatus }, ipHash);
          return jsonResponse({ ok: true, evaluation: existing }, 200);
        }

        const obj = {
          id: genId("eval"),
          resultId: resultId,
          hrStatus: hrStatus,
          hrNotes: String(payload.hrNotes || "").trim(),
          reviewedBy: String(payload.reviewedBy || "hrd"),
          createdAt: ts,
          updatedAt: ts
        };
        appendRowObj(evalTable.sheet, evalTable.headers, obj);
        writeAudit(ss, "hrd", "EVAL_CREATE", "Evaluations", obj.id, { resultId: resultId, hrStatus: hrStatus }, ipHash);
        return jsonResponse({ ok: true, evaluation: obj }, 201);
      }

      if (action === "result.delete") {
        const resTable = readTable(ss, SHEETS.RESULTS);
        const row = findRowById(resTable, payload.id);
        if (!row) return jsonResponse({ ok: false, error: "Hasil tes tidak ditemukan." }, 404);
        resTable.sheet.deleteRow(row._rowIndex);

        const evalTable = readTable(ss, SHEETS.EVALUATIONS);
        const ev = evalTable.rows.find((r) => String(r.resultId) === String(row.id));
        if (ev) evalTable.sheet.deleteRow(ev._rowIndex);

        writeAudit(ss, "hrd", "RESULT_DELETE", "Results", String(row.id), { testType: String(row.testType) }, ipHash);
        return jsonResponse({ ok: true, deletedId: String(row.id) }, 200);
      }

      if (action === "settings.update") {
        const currentPub = getPublicSettings(ss);
        if (payload.expectedUpdatedAt && String(currentPub.updatedAt) !== String(payload.expectedUpdatedAt)) {
          return jsonResponse(
            { ok: false, error: "Pengaturan telah diubah di perangkat lain. Muat ulang terlebih dahulu.", latest: currentPub },
            409
          );
        }

        if (payload.companyName !== undefined) upsertSetting(ss, "companyName", String(payload.companyName).trim() || "Perusahaan", false);
        if (payload.defaultDurationMinutes !== undefined) upsertSetting(ss, "defaultDurationMinutes", String(Math.max(0, Number(payload.defaultDurationMinutes))), false);
        if (payload.defaultPapiDurationMinutes !== undefined) upsertSetting(ss, "defaultPapiDurationMinutes", String(Math.max(0, Number(payload.defaultPapiDurationMinutes))), false);
        if (payload.defaultShowResultToCandidate !== undefined) upsertSetting(ss, "defaultShowResultToCandidate", Boolean(payload.defaultShowResultToCandidate), false);
        if (payload.allowOpenAccess !== undefined) upsertSetting(ss, "allowOpenAccess", Boolean(payload.allowOpenAccess), false);

        let newSessionVersion = null;
        if (payload.newPinHash && payload.newPinSalt) {
          const { map } = getSettingsMap(ss);
          const curVer = map["sessionVersion"] ? Number(map["sessionVersion"].value) : 1;
          newSessionVersion = curVer + 1;
          upsertSetting(ss, "hrPinHash", String(payload.newPinHash), true);
          upsertSetting(ss, "hrPinSalt", String(payload.newPinSalt), true);
          upsertSetting(ss, "hrPinAlgo", String(payload.newPinAlgo || "node-scrypt"), true);
          upsertSetting(ss, "hrPinIterations", String(payload.newPinIterations || 0), true);
          upsertSetting(ss, "sessionVersion", String(newSessionVersion), true);
          writeAudit(ss, "hrd", "PIN_CHANGE", "Settings", "hrPinHash", { sessionVersion: newSessionVersion }, ipHash);
        }

        writeAudit(ss, "hrd", "SETTINGS_UPDATE", "Settings", "public", { companyName: payload.companyName }, ipHash);
        return jsonResponse({ ok: true, settings: getPublicSettings(ss), sessionVersion: newSessionVersion }, 200);
      }

      if (action === "migrate.bulk") {
        const invitationsIn = Array.isArray(payload.invitations) ? payload.invitations : [];
        const resultsIn = Array.isArray(payload.results) ? payload.results : [];
        const settingsIn = payload.settings || null;

        let migratedInv = 0;
        let migratedRes = 0;
        let skippedRes = 0;

        if (settingsIn && typeof settingsIn === "object") {
          if (settingsIn.companyName) upsertSetting(ss, "companyName", String(settingsIn.companyName).trim(), false);
          if (settingsIn.defaultDurationMinutes !== undefined) upsertSetting(ss, "defaultDurationMinutes", String(Number(settingsIn.defaultDurationMinutes)), false);
          if (settingsIn.defaultPapiDurationMinutes !== undefined) upsertSetting(ss, "defaultPapiDurationMinutes", String(Number(settingsIn.defaultPapiDurationMinutes)), false);
          if (settingsIn.defaultShowResultToCandidate !== undefined) upsertSetting(ss, "defaultShowResultToCandidate", Boolean(settingsIn.defaultShowResultToCandidate), false);
        }

        const invTable = readTable(ss, SHEETS.INVITATIONS);
        const existingInvCodes = new Set(invTable.rows.map((r) => String(r.code).toUpperCase()));
        invitationsIn.forEach((inv) => {
          const code = String(inv.code || genInviteCode()).toUpperCase();
          if (existingInvCodes.has(code)) return;
          const ts = nowIso();
          const cand = upsertCandidate(ss, {
            name: inv.candidateName || "Kandidat",
            email: inv.candidateEmail || "",
            position: inv.position || "-"
          });
          appendRowObj(invTable.sheet, invTable.headers, {
            id: inv.id ? String(inv.id) : genId("inv"),
            code: code,
            testType: VALID_TEST_TYPES.includes(inv.testType) ? inv.testType : "DISC",
            candidateId: cand.id,
            candidateName: String(inv.candidateName || ""),
            candidateEmail: String(inv.candidateEmail || ""),
            position: String(inv.position || "-"),
            durationMinutes: Number(inv.durationMinutes || 15),
            showResultToCandidate: inv.showResultToCandidate !== false,
            status: VALID_INVITE_STATUSES.includes(inv.status) ? inv.status : "Menunggu",
            completedTestsJson: JSON.stringify(inv.status === "Selesai" ? expectedTestsForPackage(inv.testType || "DISC") : []),
            usedAt: inv.status === "Selesai" ? ts : "",
            expiresAt: "",
            createdAt: String(inv.createdAt || ts),
            updatedAt: ts
          });
          existingInvCodes.add(code);
          migratedInv++;
        });

        const resTable = readTable(ss, SHEETS.RESULTS);
        const evalTable = readTable(ss, SHEETS.EVALUATIONS);
        const existingSubIds = new Set(resTable.rows.map((r) => String(r.submissionId)));
        const existingResIds = new Set(resTable.rows.map((r) => String(r.id)));

        resultsIn.forEach((r) => {
          const subId = String(r.submissionId || r.id || genId("mig"));
          if (existingSubIds.has(subId) || (r.id && existingResIds.has(String(r.id)))) {
            skippedRes++;
            return;
          }
          const t = VALID_RESULT_TYPES.includes(r.testType) ? r.testType : "DISC";
          const cand = upsertCandidate(ss, {
            name: r.candidateName || "Kandidat",
            email: r.candidateEmail || "",
            phone: r.candidatePhone || "",
            position: r.position || "-",
            education: r.education || ""
          });
          const ts = nowIso();
          const sum = buildResultSummary(t, r.scoreData);
          const resId = r.id ? String(r.id) : genId("res");
          appendRowObj(resTable.sheet, resTable.headers, {
            id: resId,
            submissionId: subId,
            inviteId: String(r.inviteId || ""),
            inviteCode: String(r.inviteCode || ""),
            candidateId: cand.id,
            candidateName: String(r.candidateName || ""),
            candidateEmail: String(r.candidateEmail || ""),
            candidatePhone: String(r.candidatePhone || ""),
            position: String(r.position || "-"),
            education: String(r.education || ""),
            companyName: String(r.companyName || getPublicSettings(ss).companyName),
            testType: t,
            summaryLabel: sum.summaryLabel,
            primaryScore: sum.primaryScore,
            durationSeconds: Number(r.durationSeconds || 0),
            tabSwitches: Number(r.tabSwitches || 0),
            completedAt: String(r.completedAt || ts),
            answersJson: JSON.stringify(r.answers || null),
            scoreDataJson: JSON.stringify(r.scoreData || null),
            createdAt: String(r.completedAt || ts),
            updatedAt: ts
          });
          appendRowObj(evalTable.sheet, evalTable.headers, {
            id: genId("eval"),
            resultId: resId,
            hrStatus: VALID_HR_STATUSES.includes(r.hrStatus) ? r.hrStatus : "Baru",
            hrNotes: String(r.hrNotes || ""),
            reviewedBy: "migration",
            createdAt: ts,
            updatedAt: ts
          });
          existingSubIds.add(subId);
          existingResIds.add(resId);
          migratedRes++;
        });

        writeAudit(
          ss,
          "hrd",
          "MIGRATION",
          "Spreadsheet",
          ss.getId(),
          { migratedInv: migratedInv, migratedRes: migratedRes, skippedRes: skippedRes },
          ipHash
        );
        return jsonResponse(
          { ok: true, migratedInv: migratedInv, migratedRes: migratedRes, skippedRes: skippedRes },
          200
        );
      }

      return jsonResponse({ ok: false, error: "Action tidak dikenali: " + action }, 400);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) }, 500);
  }
}
