/**
 * Adapter Penyimpanan Terpadu — Vercel API Routes -> Google Sheets
 * - Cache memori untuk baca cepat di UI
 * - Draft tes sementara & antrean retry offline tetap di localStorage
 * - Tidak menyimpan PIN HRD atau URL/secret Apps Script di browser
 */
(function () {
  const KEYS = {
    LEGACY_INVITATIONS: "disc_app_invitations_v1",
    LEGACY_RESULTS: "disc_app_results_v1",
    LEGACY_SETTINGS: "disc_app_settings_v1",
    DRAFT_TEST: "disc_app_draft_test_v1",
    PENDING_SUBMISSIONS: "disc_app_pending_submissions_v1"
  };

  const DEFAULT_PUBLIC_SETTINGS = {
    companyName: "Sistem Asesmen HRD",
    defaultDurationMinutes: 15,
    defaultPapiDurationMinutes: 25,
    defaultShowResultToCandidate: true,
    allowOpenAccess: true,
    updatedAt: ""
  };

  const cache = {
    settings: { ...DEFAULT_PUBLIC_SETTINGS },
    invitations: [],
    results: [],
    loaded: false
  };

  function safeRead(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Abaikan jika quota penuh
    }
  }

  function generateId(prefix) {
    if (window.crypto && window.crypto.randomUUID) {
      return `${prefix}_${window.crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  async function apiFetch(path, options = {}) {
    const res = await fetch(path, {
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    });

    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }

    if (!res.ok || !data || data.ok === false) {
      const err = new Error(
        (data && data.error) || `Permintaan gagal (HTTP ${res.status}).`
      );
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // Public config
  async function loadPublicConfig() {
    try {
      const data = await apiFetch("/api/public/config", { method: "GET" });
      cache.settings = { ...DEFAULT_PUBLIC_SETTINGS, ...(data.config || {}) };
      return cache.settings;
    } catch (_) {
      return cache.settings;
    }
  }

  function getSettings() {
    return { ...DEFAULT_PUBLIC_SETTINGS, ...cache.settings };
  }

  // Auth HRD
  async function checkHrdSession() {
    try {
      const data = await apiFetch("/api/hrd/session", { method: "GET" });
      return Boolean(data.authenticated);
    } catch (_) {
      return false;
    }
  }

  async function loginHrd(pin) {
    return apiFetch("/api/hrd/login", {
      method: "POST",
      body: JSON.stringify({ pin })
    });
  }

  async function logoutHrd() {
    cache.invitations = [];
    cache.results = [];
    cache.loaded = false;
    return apiFetch("/api/hrd/logout", { method: "POST" });
  }

  async function loadHrdBootstrap() {
    const data = await apiFetch("/api/hrd/bootstrap", { method: "GET" });
    cache.invitations = Array.isArray(data.invitations) ? data.invitations : [];
    cache.results = (Array.isArray(data.results) ? data.results : []).map((r) => ({
      ...r,
      testType: r.testType || "DISC"
    }));
    cache.settings = { ...DEFAULT_PUBLIC_SETTINGS, ...(data.settings || {}) };
    cache.loaded = true;
    return data;
  }

  // Invitations
  function getInvitations() {
    return cache.invitations;
  }

  async function resolveInviteCode(code) {
    const data = await apiFetch(`/api/invites/resolve?code=${encodeURIComponent(code)}`, {
      method: "GET"
    });
    return data.invite;
  }

  async function createInvitation(payload) {
    const data = await apiFetch("/api/hrd/invitations", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (data.invitation) {
      cache.invitations.unshift(data.invitation);
    }
    return data.invitation;
  }

  async function updateInvitation(payload) {
    const data = await apiFetch("/api/hrd/invitations", {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    if (data.invitation) {
      const idx = cache.invitations.findIndex((i) => i.id === data.invitation.id);
      if (idx >= 0) cache.invitations[idx] = data.invitation;
    }
    return data.invitation;
  }

  async function deleteInvitation(id) {
    await apiFetch(`/api/hrd/invitations?id=${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
    cache.invitations = cache.invitations.filter((item) => item.id !== id);
  }

  // Results & Evaluations
  function getResults() {
    return cache.results;
  }

  async function submitResultToServer(submission) {
    const body = {
      submissionId: submission.submissionId || generateId("sub"),
      testType: submission.testType || "DISC",
      inviteCode: submission.inviteCode || "",
      candidateName: submission.candidateName,
      candidateEmail: submission.candidateEmail || "",
      candidatePhone: submission.candidatePhone || "",
      position: submission.position || "-",
      education: submission.education || "",
      durationSeconds: submission.durationSeconds || 0,
      tabSwitches: submission.tabSwitches || 0,
      completedAt: submission.completedAt || new Date().toISOString(),
      answers: submission.answers,
      scoreData: submission.scoreData
    };

    try {
      const data = await apiFetch("/api/results/submit", {
        method: "POST",
        body: JSON.stringify(body)
      });
      removePendingSubmission(body.submissionId);
      return { ok: true, queued: false, duplicate: Boolean(data.duplicate), record: data.result };
    } catch (err) {
      // Jika kesalahan jaringan / server sementara (bukan 400/403/404/409), simpan ke antrean retry offline
      const isPermanent = err.status && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429;
      if (!isPermanent) {
        enqueuePendingSubmission(body);
        return {
          ok: false,
          queued: true,
          error: err.message || "Koneksi terputus. Hasil disimpan sementara di browser.",
          record: {
            id: body.submissionId,
            ...body,
            companyName: getSettings().companyName,
            hrStatus: "Baru",
            hrNotes: ""
          }
        };
      }
      throw err;
    }
  }

  async function updateEvaluation(resultId, patch) {
    const existing = cache.results.find((r) => r.id === resultId);
    const data = await apiFetch("/api/hrd/evaluations", {
      method: "PATCH",
      body: JSON.stringify({
        resultId,
        hrStatus: patch.hrStatus !== undefined ? patch.hrStatus : existing?.hrStatus || "Baru",
        hrNotes: patch.hrNotes !== undefined ? patch.hrNotes : existing?.hrNotes || "",
        expectedUpdatedAt: patch.expectedUpdatedAt || existing?.evaluationUpdatedAt || ""
      })
    });
    if (existing && data.evaluation) {
      existing.hrStatus = data.evaluation.hrStatus;
      existing.hrNotes = data.evaluation.hrNotes;
      existing.evaluationId = data.evaluation.id;
      existing.evaluationUpdatedAt = data.evaluation.updatedAt;
    }
    return data.evaluation;
  }

  async function deleteResult(id) {
    await apiFetch(`/api/hrd/results?id=${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
    cache.results = cache.results.filter((r) => r.id !== id);
  }

  async function saveSettings(patch) {
    const data = await apiFetch("/api/hrd/settings", {
      method: "PATCH",
      body: JSON.stringify({
        ...patch,
        expectedUpdatedAt: patch.expectedUpdatedAt ?? cache.settings.updatedAt ?? ""
      })
    });
    if (data.settings) {
      cache.settings = { ...DEFAULT_PUBLIC_SETTINGS, ...data.settings };
    }
    return data;
  }

  // Antrean Retry Offline di localStorage
  function getPendingSubmissions() {
    return safeRead(KEYS.PENDING_SUBMISSIONS, []);
  }

  function enqueuePendingSubmission(payload) {
    const list = getPendingSubmissions();
    if (!list.some((x) => x.submissionId === payload.submissionId)) {
      list.push(payload);
      safeWrite(KEYS.PENDING_SUBMISSIONS, list);
    }
  }

  function removePendingSubmission(submissionId) {
    const list = getPendingSubmissions().filter((x) => x.submissionId !== submissionId);
    safeWrite(KEYS.PENDING_SUBMISSIONS, list);
  }

  async function flushPendingSubmissions() {
    const pending = getPendingSubmissions();
    let sent = 0;
    let failed = 0;
    for (const item of pending) {
      try {
        const res = await apiFetch("/api/results/submit", {
          method: "POST",
          body: JSON.stringify(item)
        });
        if (res.ok) {
          removePendingSubmission(item.submissionId);
          sent++;
        }
      } catch (err) {
        if (err.status && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429) {
          removePendingSubmission(item.submissionId);
        } else {
          failed++;
        }
      }
    }
    return { sent, failed, remaining: getPendingSubmissions().length };
  }

  // Draft sementara pengerjaan tes di browser
  function getDraftTest() {
    return safeRead(KEYS.DRAFT_TEST, null);
  }

  function saveDraftTest(draft) {
    safeWrite(KEYS.DRAFT_TEST, draft);
  }

  function clearDraftTest() {
    localStorage.removeItem(KEYS.DRAFT_TEST);
  }

  // Kode hasil portabel (DISC1: / PAPI1: / CFIT1:) tetap didukung untuk backup & import
  function encodePortableResult(record) {
    const testType = record.testType || "DISC";
    let packedAnswers;
    let prefix = "DISC1:";
    if (testType === "PAPI") {
      packedAnswers = record.answers.join("");
      prefix = "PAPI1:";
    } else if (testType === "CFIT") {
      packedAnswers = record.answers;
      prefix = "CFIT1:";
    } else {
      packedAnswers = record.answers.map((x) => [x.most, x.least]);
    }

    const compact = {
      v: 1,
      t: testType,
      id: record.id,
      inv: record.inviteId,
      ic: record.inviteCode,
      co: record.companyName,
      n: record.candidateName,
      e: record.candidateEmail,
      ph: record.candidatePhone,
      p: record.position,
      ed: record.education,
      dur: record.durationSeconds,
      ts: record.tabSwitches,
      at: record.completedAt,
      a: packedAnswers
    };
    return prefix + window.DISCEngine.encodePayload(compact);
  }

  function scoreByType(testType, answers) {
    if (testType === "PAPI") return window.PAPIEngine.scorePapiAssessment(answers);
    if (testType === "CFIT") return window.CFITEngine.scoreCfitAssessment(answers);
    return window.DISCEngine.scoreDiscAssessment(answers);
  }

  function detectJsonTestType(rec) {
    if (rec.testType === "CFIT" || (rec.answers && !Array.isArray(rec.answers) && rec.answers.series)) return "CFIT";
    if (rec.testType === "PAPI" || (Array.isArray(rec.answers) && rec.answers.length === window.PAPI_QUESTIONS.length)) return "PAPI";
    return "DISC";
  }

  function parseImportPayload(input) {
    const trimmed = (input || "").trim();
    if (!trimmed) throw new Error("Kode hasil atau data JSON kosong.");

    if (trimmed.startsWith("{")) {
      const parsed = JSON.parse(trimmed);
      if (parsed.answers && parsed.candidateName) {
        const t = detectJsonTestType(parsed);
        const scoreData = scoreByType(t, parsed.answers);
        return [{ ...parsed, testType: t, scoreData }];
      }
      if (Array.isArray(parsed.results)) {
        const recs = [];
        parsed.results.forEach((r) => {
          if (r.answers && r.candidateName) {
            const t = detectJsonTestType(r);
            const scoreData = scoreByType(t, r.answers);
            recs.push({ ...r, testType: t, scoreData });
          }
        });
        if (!recs.length) throw new Error("Tidak ada hasil valid di dalam file JSON.");
        return recs;
      }
      throw new Error("Format JSON hasil tes tidak dikenali.");
    }

    const isPapiToken = trimmed.startsWith("PAPI1:");
    const isCfitToken = trimmed.startsWith("CFIT1:");
    const tokenBody = trimmed.replace(/^(DISC1:|PAPI1:|CFIT1:)/, "");
    const compact = window.DISCEngine.decodePayload(tokenBody);

    if (isCfitToken || compact?.t === "CFIT") {
      if (!compact || !compact.a || !Array.isArray(compact.a.series)) {
        throw new Error("Kode hasil CFIT tidak valid atau rusak.");
      }
      return [
        {
          id: compact.id,
          submissionId: compact.id || generateId("imp"),
          testType: "CFIT",
          companyName: compact.co || getSettings().companyName,
          candidateName: compact.n,
          candidateEmail: compact.e || "",
          candidatePhone: compact.ph || "",
          position: compact.p || "-",
          education: compact.ed || "",
          durationSeconds: compact.dur || 0,
          tabSwitches: compact.ts || 0,
          completedAt: compact.at || new Date().toISOString(),
          answers: compact.a,
          scoreData: window.CFITEngine.scoreCfitAssessment(compact.a)
        }
      ];
    }

    if (isPapiToken || compact?.t === "PAPI") {
      const answers = typeof compact.a === "string" ? compact.a.split("") : compact.a;
      if (!Array.isArray(answers) || answers.length !== window.PAPI_QUESTIONS.length) {
        throw new Error("Kode hasil PAPI Kostick tidak valid atau rusak.");
      }
      return [
        {
          id: compact.id,
          submissionId: compact.id || generateId("imp"),
          testType: "PAPI",
          companyName: compact.co || getSettings().companyName,
          candidateName: compact.n,
          candidateEmail: compact.e || "",
          candidatePhone: compact.ph || "",
          position: compact.p || "-",
          education: compact.ed || "",
          durationSeconds: compact.dur || 0,
          tabSwitches: compact.ts || 0,
          completedAt: compact.at || new Date().toISOString(),
          answers,
          scoreData: window.PAPIEngine.scorePapiAssessment(answers)
        }
      ];
    }

    if (!compact || !Array.isArray(compact.a) || compact.a.length !== window.DISC_QUESTIONS.length) {
      throw new Error("Kode hasil tes tidak valid atau rusak.");
    }

    const answers = compact.a.map((pair) => ({ most: pair[0], least: pair[1] }));
    return [
      {
        id: compact.id,
        submissionId: compact.id || generateId("imp"),
        testType: "DISC",
        companyName: compact.co || getSettings().companyName,
        candidateName: compact.n,
        candidateEmail: compact.e || "",
        candidatePhone: compact.ph || "",
        position: compact.p || "-",
        education: compact.ed || "",
        durationSeconds: compact.dur || 0,
        tabSwitches: compact.ts || 0,
        completedAt: compact.at || new Date().toISOString(),
        answers,
        scoreData: window.DISCEngine.scoreDiscAssessment(answers)
      }
    ];
  }

  async function importPortableResult(input) {
    const records = parseImportPayload(input);
    const data = await apiFetch("/api/hrd/import", {
      method: "POST",
      body: JSON.stringify({ records })
    });
    await loadHrdBootstrap();
    return {
      importedCount: data.importedCount || 0,
      candidateName: records.length === 1 ? records[0].candidateName : ""
    };
  }

  // Migrasi data lama dari localStorage / backup JSON ke Google Sheets
  function readLegacyLocalData() {
    const invs = safeRead(KEYS.LEGACY_INVITATIONS, []);
    const res = safeRead(KEYS.LEGACY_RESULTS, []);
    const set = safeRead(KEYS.LEGACY_SETTINGS, null);
    const cleanSettings = set
      ? {
          companyName: set.companyName,
          defaultDurationMinutes: set.defaultDurationMinutes,
          defaultPapiDurationMinutes: set.defaultPapiDurationMinutes,
          defaultShowResultToCandidate: set.defaultShowResultToCandidate
        }
      : null;
    return {
      invitations: Array.isArray(invs) ? invs : [],
      results: Array.isArray(res) ? res : [],
      settings: cleanSettings
    };
  }

  async function migrateLegacyData(payload) {
    const data = await apiFetch("/api/hrd/migrate", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    await loadHrdBootstrap();
    return data;
  }

  function exportAllCsv() {
    const results = getResults();
    const papiCols = window.PAPI_WHEEL_ORDER;
    const headers = [
      "ID",
      "Jenis Tes",
      "Tanggal Selesai",
      "Nama Kandidat",
      "Email",
      "No HP",
      "Posisi Dilamar",
      "Profil / Ringkasan Utama",
      "Keterangan Profil / Klasifikasi",
      "DISC G3 (D/I/S/C)",
      "CFIT Raw / IQ",
      ...papiCols.map((c) => `PAPI_${c}`),
      "Durasi (detik)",
      "Pindah Tab",
      "Status HRD",
      "Catatan HRD"
    ];

    const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

    const rows = results.map((r) => {
      const t = r.testType || "DISC";
      let summary = "";
      let title = "";
      let discStr = "-";
      let cfitStr = "-";

      if (t === "PAPI") {
        summary = r.scoreData.synthesis.summaryBadge;
        title = r.scoreData.synthesis.headline;
      } else if (t === "CFIT") {
        summary = `IQ ${r.scoreData.iq} (${r.scoreData.rawTotal}/50)`;
        title = r.scoreData.classification.label;
        cfitStr = `Raw ${r.scoreData.rawTotal}/50 | IQ ${r.scoreData.iq} (P${r.scoreData.percentile})`;
      } else {
        summary = r.scoreData.patterns.change.displayCode;
        title = r.scoreData.profile.title;
        discStr = ["D", "I", "S", "C"].map((d) => `${d}:${r.scoreData.graphs.change[d]}`).join(" ");
      }

      const papiVals = papiCols.map((c) => (t === "PAPI" ? r.scoreData.scores[c] : ""));

      return [
        r.id,
        t === "PAPI" ? "PAPI Kostick" : t === "CFIT" ? "CFIT Skala 3" : "DISC",
        new Date(r.completedAt).toLocaleString("id-ID"),
        r.candidateName,
        r.candidateEmail,
        r.candidatePhone,
        r.position,
        summary,
        title,
        discStr,
        cfitStr,
        ...papiVals,
        r.durationSeconds,
        r.tabSwitches,
        r.hrStatus,
        r.hrNotes
      ];
    });

    return "\uFEFF" + [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
  }

  function buildDiscAnswersFromBias(mostBiasDim, leastBiasDim) {
    return window.DISC_QUESTIONS.map((q, idx) => {
      const dims = q.items.map((it) => it.dim);
      let mIdx = dims.indexOf(mostBiasDim);
      let lIdx = dims.indexOf(leastBiasDim);
      if (idx % 5 === 0) mIdx = (mIdx + 1) % 4;
      if (idx % 6 === 0) lIdx = (lIdx + 2) % 4;
      if (mIdx === lIdx) lIdx = (mIdx + 1) % 4;
      return { most: mIdx, least: lIdx };
    });
  }

  function buildPapiAnswersFromPreferred(preferredDims) {
    return window.PAPI_QUESTIONS.map((q, idx) => {
      const aRank = preferredDims.indexOf(q.a.dim);
      const bRank = preferredDims.indexOf(q.b.dim);
      if (aRank !== -1 && bRank === -1) return "A";
      if (bRank !== -1 && aRank === -1) return "B";
      if (aRank !== -1 && bRank !== -1) return aRank < bRank ? "A" : "B";
      return idx % 2 === 0 ? "A" : "B";
    });
  }

  function buildCfitAnswersWithTargetAccuracy(accuracyRatio) {
    const out = {};
    let counter = 0;
    window.CFIT_SUBTESTS.forEach((st) => {
      out[st.id] = st.items.map((item) => {
        counter++;
        const isCorrect = (counter % 10) / 10 < accuracyRatio;
        if (st.pickCount === 2) return isCorrect ? item.answers.slice() : ["A", "B"];
        return isCorrect ? item.answer : item.answer === "A" ? "B" : "A";
      });
    });
    return out;
  }

  async function seedSampleData() {
    const records = [];
    const arif = {
      candidateName: "Arif Nugroho",
      candidateEmail: "arif.nugroho@email.com",
      candidatePhone: "0812-3344-5566",
      position: "Management Trainee / Junior Supervisor",
      education: "S1 Teknik Industri",
      hrStatus: "Shortlist",
      hrNotes: "Data contoh paket lengkap 3 tes."
    };

    const arifDiscAns = buildDiscAnswersFromBias("D", "S");
    records.push({
      ...arif,
      submissionId: "sample_arif_disc",
      testType: "DISC",
      durationSeconds: 430,
      tabSwitches: 0,
      answers: arifDiscAns,
      scoreData: window.DISCEngine.scoreDiscAssessment(arifDiscAns)
    });

    const arifPapiAns = buildPapiAnswersFromPreferred(["L", "A", "G", "I", "R", "N", "E"]);
    records.push({
      ...arif,
      submissionId: "sample_arif_papi",
      testType: "PAPI",
      durationSeconds: 780,
      tabSwitches: 0,
      answers: arifPapiAns,
      scoreData: window.PAPIEngine.scorePapiAssessment(arifPapiAns)
    });

    const arifCfitAns = buildCfitAnswersWithTargetAccuracy(0.76);
    records.push({
      ...arif,
      submissionId: "sample_arif_cfit",
      testType: "CFIT",
      durationSeconds: 675,
      tabSwitches: 0,
      answers: arifCfitAns,
      scoreData: window.CFITEngine.scoreCfitAssessment(arifCfitAns)
    });

    await apiFetch("/api/hrd/import", {
      method: "POST",
      body: JSON.stringify({ records })
    });
    await loadHrdBootstrap();
  }

  window.DISCStorage = {
    generateId,
    loadPublicConfig,
    getSettings,
    checkHrdSession,
    loginHrd,
    logoutHrd,
    loadHrdBootstrap,
    getInvitations,
    resolveInviteCode,
    createInvitation,
    updateInvitation,
    deleteInvitation,
    getResults,
    submitResultToServer,
    updateEvaluation,
    deleteResult,
    saveSettings,
    getPendingSubmissions,
    flushPendingSubmissions,
    getDraftTest,
    saveDraftTest,
    clearDraftTest,
    encodePortableResult,
    importPortableResult,
    readLegacyLocalData,
    migrateLegacyData,
    exportAllCsv,
    seedSampleData
  };
})();
