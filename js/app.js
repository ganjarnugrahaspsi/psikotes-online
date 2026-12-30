/**
 * Controller Aplikasi Psikotes Online Terpadu (DISC, PAPI Kostick & CFIT Skala 3)
 */
(function () {
  const {
    DISC_QUESTIONS,
    DISCEngine,
    PAPI_QUESTIONS,
    PAPIEngine,
    CFIT_SUBTESTS,
    renderCfitFigureSvg,
    CFITEngine,
    IntegratedReportEngine,
    DISCStorage
  } = window;

  const state = {
    currentView: "portal", // portal | test | result | hrd
    hrUnlocked: false,
    hrTab: "results", // results | invites | analytics | settings
    selectedPortalTest: "DISC", // DISC | PAPI | CFIT
    activeInvite: null,
    testSession: null,
    timerHandle: null,
    lastSubmittedRecord: null,
    lastShowResultToCandidate: true,
    lastNextTestInfo: null, // { nextTest, candidate, invite }
    modalResultId: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "default") {
    const container = $("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "error" : type === "success" ? "success" : ""}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function formatDuration(seconds) {
    const s = Math.max(0, Math.round(seconds || 0));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (_) {
      return iso;
    }
  }

  function dimBadgeHtml(code) {
    const first = (code || "B")[0];
    const map = { D: "badge-red", I: "badge-amber", S: "badge-green", C: "badge-blue" };
    return `<span class="badge ${map[first] || "badge-slate"}">${escapeHtml(code)}</span>`;
  }

  function testTypeBadgeHtml(testType) {
    if (testType === "PAPI") return '<span class="badge badge-blue">PAPI Kostick</span>';
    if (testType === "CFIT") return '<span class="badge badge-amber">CFIT IQ</span>';
    if (testType === "BOTH") return '<span class="badge badge-green">DISC + PAPI</span>';
    if (testType === "ALL") return '<span class="badge badge-green">DISC + PAPI + CFIT</span>';
    return '<span class="badge badge-slate">DISC</span>';
  }

  function hrStatusBadge(status) {
    const map = {
      Baru: "badge-slate",
      Shortlist: "badge-blue",
      Interview: "badge-amber",
      Diterima: "badge-green",
      Ditolak: "badge-red"
    };
    return `<span class="badge ${map[status] || "badge-slate"}">${escapeHtml(status || "Baru")}</span>`;
  }

  function copyText(text, successMsg = "Berhasil disalin ke clipboard.") {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg, "success"),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg, "success");
    } catch (_) {
      showToast("Gagal menyalin otomatis. Silakan salin manual.", "error");
    }
    ta.remove();
  }

  function downloadFile(filename, content, mimeType = "application/json") {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function switchView(viewName) {
    state.currentView = viewName;
    ["portal", "test", "result", "hrd"].forEach((v) => {
      const el = $(`view-${v}`);
      if (el) el.classList.toggle("hidden", v !== viewName);
    });
    $("nav-btn-portal").className = `btn ${viewName === "portal" ? "btn-primary" : "btn-ghost"} btn-sm`;
    $("nav-btn-hrd").className = `btn ${viewName === "hrd" ? "btn-primary" : "btn-ghost"} btn-sm`;

    if (viewName === "hrd") renderHrdView();
    else if (viewName === "portal") renderPortalView();
  }

  function updateBrandHeader() {
    const settings = DISCStorage.getSettings();
    $("brand-company-name").textContent = settings.companyName || "Sistem Asesmen HRD";
  }

  function setButtonLoading(btn, isLoading, loadingText = "Menyimpan...") {
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.origText) btn.dataset.origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = loadingText;
    } else {
      btn.disabled = false;
      if (btn.dataset.origText) {
        btn.textContent = btn.dataset.origText;
        delete btn.dataset.origText;
      }
    }
  }

  async function checkUrlInvite() {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get("invite") || "").trim();
    if (!code) return;
    try {
      const inv = await DISCStorage.resolveInviteCode(code);
      state.activeInvite = inv;
      renderPortalView();
      showToast(`Undangan tes untuk ${inv.candidateName} berhasil dimuat.`, "success");
    } catch (err) {
      showToast(err.message || "Kode undangan pada URL tidak valid atau sudah digunakan.", "error");
    }
  }

  function buildInviteUrl(invite) {
    const base = window.location.href.split("?")[0].split("#")[0];
    return `${base}?invite=${encodeURIComponent(invite.code)}`;
  }

  // PORTAL VIEW
  function renderPortalInstructions(testType) {
    const box = $("portal-instruction-box");
    if (testType === "PAPI") {
      box.innerHTML = `
        <h4>Petunjuk Pengisian PAPI Kostick (90 Soal)</h4>
        <ul>
          <li>Terdapat <strong>90 pasang pernyataan</strong> (pilihan <strong>A</strong> dan <strong>B</strong>).</li>
          <li>Pilih <strong>satu pernyataan</strong> yang paling menggambarkan perilaku atau preferensi kerja Anda.</li>
          <li>Jika kedua pernyataan terasa mirip, tetap pilih yang paling mendekati. Tidak ada jawaban benar atau salah.</li>
        </ul>
      `;
    } else if (testType === "CFIT") {
      box.innerHTML = `
        <h4>Petunjuk Tes Penalaran Non-Verbal CFIT Skala 3 (4 Subtes)</h4>
        <ul>
          <li>Terdiri dari 4 subtes berbatas waktu: <strong>Subtes 1 Series</strong> (13 soal, 3 mnt), <strong>Subtes 2 Classification</strong> (14 soal, 4 mnt — pilih 2 huruf!), <strong>Subtes 3 Matrices</strong> (13 soal, 3 mnt), dan <strong>Subtes 4 Conditions</strong> (10 soal, 2.5 mnt).</li>
          <li>Jika waktu subtes habis, sistem otomatis menyimpan jawaban dan berlanjut ke subtes berikutnya.</li>
          <li>Kerjakan secepat dan seteliti mungkin.</li>
        </ul>
      `;
    } else {
      box.innerHTML = `
        <h4>Petunjuk Pengisian Psikotes DISC (24 Kelompok)</h4>
        <ul>
          <li>Pada setiap nomor terdapat <strong>4 pernyataan</strong>.</li>
          <li>Pilih <strong>1 pernyataan pada kolom P (Paling)</strong> yang paling menggambarkan diri Anda.</li>
          <li>Pilih <strong>1 pernyataan pada kolom K (Kurang)</strong> yang paling kurang menggambarkan diri Anda.</li>
          <li>Dalam satu nomor, pilihan <strong>P</strong> dan <strong>K</strong> tidak boleh pada pernyataan yang sama.</li>
        </ul>
      `;
    }
  }

  function renderPortalView() {
    updateBrandHeader();
    const settings = DISCStorage.getSettings();
    const banner = $("portal-invite-banner");
    const draft = DISCStorage.getDraftTest();

    const pending = DISCStorage.getPendingSubmissions();
    if (pending.length > 0) {
      $("portal-pending-banner").classList.remove("hidden");
      $("portal-pending-info").textContent = `${pending.length} hasil tes belum terkirim karena koneksi terputus. Klik tombol di bawah untuk mengirim ulang.`;
    } else {
      $("portal-pending-banner").classList.add("hidden");
    }

    if (draft && draft.candidate) {
      let infoStr = "";
      if (draft.testType === "PAPI") {
        const done = (draft.answers || []).filter((a) => a === "A" || a === "B").length;
        infoStr = `[PAPI Kostick] ${draft.candidate.candidateName} (${draft.candidate.position}) — ${done}/${PAPI_QUESTIONS.length} soal terisi.`;
      } else if (draft.testType === "CFIT") {
        const st = CFIT_SUBTESTS[draft.cfitSubIdx || 0];
        infoStr = `[CFIT Skala 3] ${draft.candidate.candidateName} (${draft.candidate.position}) — Sedang di ${st.shortTitle}.`;
      } else {
        const done = (draft.answers || []).filter((a) => a && a.most !== null && a.least !== null).length;
        infoStr = `[DISC] ${draft.candidate.candidateName} (${draft.candidate.position}) — ${done}/${DISC_QUESTIONS.length} soal terisi.`;
      }
      $("portal-draft-banner").classList.remove("hidden");
      $("portal-draft-info").textContent = infoStr;
    } else {
      $("portal-draft-banner").classList.add("hidden");
    }

    $("portal-default-duration").textContent = `DISC ${settings.defaultDurationMinutes} mnt • PAPI ${settings.defaultPapiDurationMinutes} mnt • CFIT 12.5 mnt`;

    if (state.activeInvite) {
      const inv = state.activeInvite;
      const testLabels = {
        DISC: "DISC (24 Soal)",
        PAPI: "PAPI Kostick (90 Soal)",
        CFIT: "CFIT Skala 3 (4 Subtes / 50 Soal)",
        BOTH: "Paket 2 Tes (DISC → PAPI Kostick)",
        ALL: "Paket Lengkap 3 Tes (DISC → PAPI → CFIT)"
      };
      banner.classList.remove("hidden");
      banner.innerHTML = `
        <strong>Undangan Resmi Aktif (${escapeHtml(inv.code || "LINK")})</strong><br/>
        Jenis Tes: <strong>${testLabels[inv.testType] || testLabels.DISC}</strong> &bull;
        Perusahaan: <strong>${escapeHtml(inv.companyName)}</strong> &bull;
        Posisi: <strong>${escapeHtml(inv.position || "-")}</strong>
      `;
      $("cand-name").value = inv.candidateName || "";
      $("cand-email").value = inv.candidateEmail || "";
      $("cand-position").value = inv.position || "";
      $("portal-test-selector").classList.add("hidden");
      const firstType = inv.testType === "PAPI" || inv.testType === "CFIT" ? inv.testType : "DISC";
      renderPortalInstructions(firstType);
    } else {
      banner.classList.add("hidden");
      $("portal-test-selector").classList.remove("hidden");
      document.querySelectorAll("[data-select-test]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.selectTest === state.selectedPortalTest);
      });
      renderPortalInstructions(state.selectedPortalTest);
    }
  }

  async function applyInviteCodeInput() {
    const raw = $("invite-code-input").value.trim();
    if (!raw) {
      showToast("Masukkan kode atau link undangan terlebih dahulu.", "error");
      return;
    }

    let codeCandidate = raw;
    if (raw.includes("invite=")) {
      try {
        const u = new URL(raw);
        codeCandidate = u.searchParams.get("invite") || raw;
      } catch (_) {
        const parts = raw.split("invite=");
        codeCandidate = parts[1] ? parts[1].split("&")[0] : raw;
      }
    }

    const btn = $("btn-apply-invite");
    setButtonLoading(btn, true, "Memeriksa...");
    try {
      const inv = await DISCStorage.resolveInviteCode(decodeURIComponent(codeCandidate).trim());
      state.activeInvite = inv;
      renderPortalView();
      showToast(`Undangan ${inv.code} berhasil dimuat.`, "success");
    } catch (err) {
      showToast(err.message || "Kode undangan tidak ditemukan / sudah digunakan.", "error");
    } finally {
      setButtonLoading(btn, false);
    }
  }

  function launchTestSession(testType, candidate, inviteObj) {
    const settings = DISCStorage.getSettings();
    const defaultDur = testType === "PAPI" ? settings.defaultPapiDurationMinutes : settings.defaultDurationMinutes;
    const durationMinutes =
      testType === "CFIT"
        ? 0
        : inviteObj && inviteObj.durationMinutes !== undefined
          ? inviteObj.durationMinutes
          : defaultDur;

    let answers;
    if (testType === "PAPI") {
      answers = PAPI_QUESTIONS.map(() => null);
    } else if (testType === "CFIT") {
      answers = {
        series: CFIT_SUBTESTS[0].items.map(() => null),
        classification: CFIT_SUBTESTS[1].items.map(() => []),
        matrices: CFIT_SUBTESTS[2].items.map(() => null),
        conditions: CFIT_SUBTESTS[3].items.map(() => null)
      };
    } else {
      answers = DISC_QUESTIONS.map(() => ({ most: null, least: null }));
    }

    state.testSession = {
      submissionId: DISCStorage.generateId("sub"),
      testType, // DISC | PAPI | CFIT
      candidate,
      invite: inviteObj || {
        id: null,
        code: null,
        testType,
        companyName: settings.companyName,
        showResultToCandidate: settings.defaultShowResultToCandidate
      },
      answers,
      currentIdx: 0,
      cfitSubIdx: 0,
      cfitSubStartedAt: Date.now(),
      startedAt: Date.now(),
      durationMinutes,
      tabSwitches: 0
    };

    DISCStorage.saveDraftTest(state.testSession);
    switchView("test");
    renderTestRunner();
    startTimer();
  }

  function startTestFromPortal(e) {
    e.preventDefault();
    const candidateName = $("cand-name").value.trim();
    const candidateEmail = $("cand-email").value.trim();
    const candidatePhone = $("cand-phone").value.trim();
    const position = $("cand-position").value.trim();
    const education = $("cand-education").value.trim();

    if (!candidateName || !position) {
      showToast("Nama lengkap dan posisi yang dilamar wajib diisi.", "error");
      return;
    }

    const inv = state.activeInvite;
    const testType = inv
      ? inv.testType === "PAPI" || inv.testType === "CFIT"
        ? inv.testType
        : "DISC"
      : state.selectedPortalTest;
    const inviteObj = inv
      ? {
          id: inv.id,
          code: inv.code,
          testType: inv.testType || testType,
          companyName: inv.companyName,
          durationMinutes: inv.durationMinutes,
          showResultToCandidate: inv.showResultToCandidate
        }
      : null;

    launchTestSession(
      testType,
      { candidateName, candidateEmail, candidatePhone, position, education },
      inviteObj
    );
  }

  function resumeDraftTest() {
    const draft = DISCStorage.getDraftTest();
    if (!draft) return;
    state.testSession = { testType: "DISC", ...draft };
    switchView("test");
    renderTestRunner();
    startTimer();
    showToast("Melanjutkan sesi tes sebelumnya.", "success");
  }

  // TIMER
  function startTimer() {
    stopTimer();
    const sess = state.testSession;
    if (!sess) return;

    const tick = () => {
      if (!state.testSession || state.currentView !== "test") return;
      const pill = $("test-timer-pill");

      if (state.testSession.testType === "CFIT") {
        const sub = CFIT_SUBTESTS[state.testSession.cfitSubIdx];
        const elapsed = Math.floor((Date.now() - state.testSession.cfitSubStartedAt) / 1000);
        const remaining = sub.durationSeconds - elapsed;
        if (remaining <= 0) {
          stopTimer();
          if (state.testSession.cfitSubIdx < CFIT_SUBTESTS.length - 1) {
            showToast(`Waktu ${sub.shortTitle} habis! Lanjut ke subtes berikutnya.`);
            advanceCfitSubtest();
          } else {
            showToast("Waktu Subtes 4 habis! Jawaban CFIT dikirim otomatis.");
            submitTestAssessment(true);
          }
          return;
        }
        pill.textContent = `Sisa Subtes ${sub.number}: ${formatDuration(remaining)}`;
        pill.classList.toggle("warning", remaining <= 30);
        $("test-time-expired-alert").classList.add("hidden");
        return;
      }

      const elapsedSec = Math.floor((Date.now() - state.testSession.startedAt) / 1000);
      if (state.testSession.durationMinutes > 0) {
        const limitSec = state.testSession.durationMinutes * 60;
        const remaining = limitSec - elapsedSec;
        if (remaining <= 0) {
          pill.textContent = "Waktu Habis (00:00)";
          pill.classList.add("warning");
          $("test-time-expired-alert").classList.remove("hidden");
          stopTimer();
          return;
        }
        pill.textContent = `Sisa Waktu: ${formatDuration(remaining)}`;
        pill.classList.toggle("warning", remaining <= 120);
        $("test-time-expired-alert").classList.add("hidden");
      } else {
        pill.textContent = `Durasi: ${formatDuration(elapsedSec)}`;
        pill.classList.remove("warning");
        $("test-time-expired-alert").classList.add("hidden");
      }
    };

    tick();
    state.timerHandle = setInterval(tick, 1000);
  }

  function stopTimer() {
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
  }

  function advanceCfitSubtest() {
    const sess = state.testSession;
    if (!sess || sess.testType !== "CFIT") return;
    if (sess.cfitSubIdx < CFIT_SUBTESTS.length - 1) {
      sess.cfitSubIdx += 1;
      sess.currentIdx = 0;
      sess.cfitSubStartedAt = Date.now();
      DISCStorage.saveDraftTest(sess);
      renderTestRunner();
      startTimer();
    }
  }

  // TEST RUNNER
  function renderTestRunner() {
    const sess = state.testSession;
    if (!sess) return;

    const isPapi = sess.testType === "PAPI";
    const isCfit = sess.testType === "CFIT";

    $("disc-question-body-wrap").classList.toggle("hidden", isPapi || isCfit);
    $("papi-question-body-wrap").classList.toggle("hidden", !isPapi);
    $("cfit-question-body-wrap").classList.toggle("hidden", !isCfit);
    $("papi-autoadvance-wrap").classList.toggle("hidden", !isPapi);

    $("test-candidate-label").textContent = `${sess.candidate.candidateName} — ${sess.candidate.position}`;

    if (isCfit) {
      const sub = CFIT_SUBTESTS[sess.cfitSubIdx];
      const idx = sess.currentIdx;
      const item = sub.items[idx];
      const subAns = sess.answers[sub.id];
      const pick = subAns[idx];
      const total = sub.items.length;
      const answeredCount =
        sub.pickCount === 2
          ? subAns.filter((a) => Array.isArray(a) && a.length === 2).length
          : subAns.filter((a) => Boolean(a)).length;
      const pct = Math.round((answeredCount / total) * 100);

      $("test-type-badge").textContent = `CFIT • SUBTES ${sub.number}/4`;
      $("test-progress-text").textContent = `${sub.shortTitle}: ${answeredCount}/${total} terjawab`;
      $("test-progress-pct").textContent = `${pct}%`;
      $("test-progress-fill").style.width = `${pct}%`;
      $("question-number-title").textContent = `${sub.title} — Soal ${idx + 1} dari ${total}`;

      if (sub.pickCount === 2) {
        const countPick = Array.isArray(pick) ? pick.length : 0;
        $("question-status-badge").innerHTML =
          countPick === 2
            ? `<span class="badge badge-green">2 Terpilih (${pick.join(", ")})</span>`
            : `<span class="badge badge-amber">Pilih 2 Huruf (${countPick}/2)</span>`;
      } else {
        $("question-status-badge").innerHTML = pick
          ? `<span class="badge badge-green">Pilihan ${pick} Tersimpan</span>`
          : `<span class="badge badge-amber">Pilih 1 Jawaban</span>`;
      }

      $("cfit-subtest-instruction").innerHTML = `<strong>Instruksi ${escapeHtml(sub.shortTitle)}:</strong> ${escapeHtml(sub.instruction)}`;

      // Stimulus area
      const stim = $("cfit-stimulus-area");
      if (sub.id === "series") {
        stim.innerHTML =
          item.seq.map((layers) => renderCfitFigureSvg(layers, 84)).join('<span class="cfit-seq-arrow">&rarr;</span>') +
          '<span class="cfit-seq-arrow">&rarr;</span><div class="cfit-question-box">?</div>';
      } else if (sub.id === "classification") {
        stim.innerHTML = `<div style="font-size:0.9rem; font-weight:600; color:var(--text-muted);">Temukan tepat <strong>2 gambar berbeda</strong> dari 5 gambar (A–E) di bawah ini:</div>`;
      } else if (sub.id === "matrices") {
        const gridCls = item.gridSize === 2 ? "cfit-matrix-2" : "cfit-matrix-3";
        stim.innerHTML = `<div class="cfit-matrix-grid ${gridCls}">${item.cells
          .map((c) => (c ? renderCfitFigureSvg(c, 84) : '<div class="cfit-question-box">?</div>'))
          .join("")}</div>`;
      } else if (sub.id === "conditions") {
        stim.innerHTML = `
          <div style="text-align:center;">
            <div style="font-size:0.78rem; font-weight:700; color:var(--text-muted); margin-bottom:0.35rem;">GAMBAR CONTOH (TITIK ACUAN)</div>
            <div style="display:inline-block;">${renderCfitFigureSvg(item.example, 108)}</div>
          </div>
          <div style="max-width:300px; font-size:0.86rem; color:var(--text-muted);">
            Cari 1 kotak (<strong>A–E</strong>) di bawah di mana Anda dapat meletakkan titik dengan kondisi ruang yang sama persis terhadap bangun-bangunnya.
          </div>
        `;
      }

      // Options
      $("cfit-options-grid").innerHTML = item.options
        .map((layers, oIdx) => {
          const letter = sub.letters[oIdx];
          const isSel = sub.pickCount === 2 ? Array.isArray(pick) && pick.includes(letter) : pick === letter;
          return `
            <button type="button" class="cfit-option-card ${isSel ? "selected" : ""}" data-cfit-pick="${letter}">
              <div class="cfit-option-letter">${letter}</div>
              ${renderCfitFigureSvg(layers, 84)}
            </button>
          `;
        })
        .join("");

      $("nav-dots-label").textContent = `Navigasi Soal ${sub.shortTitle} (Klik untuk berpindah)`;
      $("question-nav-dots").className = "question-nav-dots";
      $("question-nav-dots").innerHTML = sub.items
        .map((_, i) => {
          const a = subAns[i];
          const done = sub.pickCount === 2 ? Array.isArray(a) && a.length === 2 : Boolean(a);
          const cls = i === idx ? "current" : done ? "done" : "";
          return `<button type="button" class="q-dot ${cls}" data-jump="${i}">${i + 1}</button>`;
        })
        .join("");

      const isLastQ = idx === total - 1;
      const isLastSub = sess.cfitSubIdx === CFIT_SUBTESTS.length - 1;
      $("btn-prev-q").disabled = idx === 0;
      $("btn-next-q").classList.toggle("hidden", isLastQ);
      $("btn-cfit-next-subtest").classList.toggle("hidden", !(isLastQ && !isLastSub));
      $("btn-submit-test").classList.toggle("hidden", !(isLastQ && isLastSub));
      $("btn-submit-test-early").classList.add("hidden");
      return;
    }

    // DISC & PAPI Runner
    $("btn-cfit-next-subtest").classList.add("hidden");
    $("nav-dots-label").textContent = "Navigasi Nomor Soal (Klik untuk berpindah)";

    const questions = isPapi ? PAPI_QUESTIONS : DISC_QUESTIONS;
    const total = questions.length;
    const idx = sess.currentIdx;
    const ans = sess.answers[idx];

    const answeredCount = isPapi
      ? sess.answers.filter((a) => a === "A" || a === "B").length
      : sess.answers.filter((a) => a.most !== null && a.least !== null).length;

    const pct = Math.round((answeredCount / total) * 100);

    $("test-type-badge").textContent = isPapi ? "PAPI KOSTICK" : "DISC";
    $("test-progress-text").textContent = `Terjawab ${answeredCount} dari ${total} nomor`;
    $("test-progress-pct").textContent = `${pct}%`;
    $("test-progress-fill").style.width = `${pct}%`;

    if (isPapi) {
      const q = questions[idx];
      $("question-number-title").textContent = `Pasangan Pernyataan ${idx + 1} dari ${total}`;
      $("question-status-badge").innerHTML = ans
        ? `<span class="badge badge-green">Pilihan ${ans} Tersimpan</span>`
        : '<span class="badge badge-amber">Pilih A atau B</span>';

      $("papi-choices-container").innerHTML = `
        <button type="button" class="papi-choice-card ${ans === "A" ? "selected" : ""}" data-papi-pick="A">
          <div class="papi-choice-letter">A</div>
          <div>${escapeHtml(q.a.text)}</div>
        </button>
        <button type="button" class="papi-choice-card ${ans === "B" ? "selected" : ""}" data-papi-pick="B">
          <div class="papi-choice-letter">B</div>
          <div>${escapeHtml(q.b.text)}</div>
        </button>
      `;

      $("question-nav-dots").className = "question-nav-dots papi-dots-compact";
      $("question-nav-dots").innerHTML = questions
        .map((_, i) => {
          const done = sess.answers[i] === "A" || sess.answers[i] === "B";
          const cls = i === idx ? "current" : done ? "done" : "";
          return `<button type="button" class="q-dot ${cls}" data-jump="${i}">${i + 1}</button>`;
        })
        .join("");
    } else {
      const q = questions[idx];
      $("question-number-title").textContent = `Kelompok Pernyataan ${idx + 1} dari ${total}`;
      const isCompleteCurrent = ans.most !== null && ans.least !== null;
      $("question-status-badge").innerHTML = isCompleteCurrent
        ? '<span class="badge badge-green">Lengkap (P & K terpilih)</span>'
        : '<span class="badge badge-amber">Pilih 1 Paling (P) & 1 Kurang (K)</span>';

      $("question-items-body").innerHTML = q.items
        .map((item, rowIdx) => {
          const isMost = ans.most === rowIdx;
          const isLeast = ans.least === rowIdx;
          const rowClass = isMost ? "is-most" : isLeast ? "is-least" : "";
          return `
            <tr class="${rowClass}">
              <td><div style="font-weight: 500; color: var(--text);">${escapeHtml(item.text)}</div></td>
              <td style="text-align: center;">
                <button type="button" class="choice-btn ${isMost ? "active-most" : ""}"
                  data-action="pick-most" data-row="${rowIdx}" title="Paling Menggambarkan">P</button>
              </td>
              <td style="text-align: center;">
                <button type="button" class="choice-btn ${isLeast ? "active-least" : ""}"
                  data-action="pick-least" data-row="${rowIdx}" title="Kurang Menggambarkan">K</button>
              </td>
            </tr>
          `;
        })
        .join("");

      $("question-nav-dots").className = "question-nav-dots";
      $("question-nav-dots").innerHTML = questions
        .map((_, i) => {
          const a = sess.answers[i];
          const done = a.most !== null && a.least !== null;
          const cls = i === idx ? "current" : done ? "done" : "";
          return `<button type="button" class="q-dot ${cls}" data-jump="${i}">${i + 1}</button>`;
        })
        .join("");
    }

    $("btn-prev-q").disabled = idx === 0;
    const isLast = idx === total - 1;
    $("btn-next-q").classList.toggle("hidden", isLast);
    $("btn-submit-test").classList.toggle("hidden", !isLast);
    $("btn-submit-test-early").classList.toggle("hidden", answeredCount < total || isLast);
  }

  function handleDiscQuestionClick(e) {
    const btn = e.target.closest("button[data-action]");
    if (!btn || !state.testSession || state.testSession.testType !== "DISC") return;
    const rowIdx = Number(btn.dataset.row);
    const action = btn.dataset.action;
    const ans = state.testSession.answers[state.testSession.currentIdx];

    if (action === "pick-most") {
      ans.most = ans.most === rowIdx ? null : rowIdx;
      if (ans.least === rowIdx) ans.least = null;
    } else if (action === "pick-least") {
      ans.least = ans.least === rowIdx ? null : rowIdx;
      if (ans.most === rowIdx) ans.most = null;
    }

    DISCStorage.saveDraftTest(state.testSession);
    renderTestRunner();
  }

  function pickPapiAnswer(choice) {
    const sess = state.testSession;
    if (!sess || sess.testType !== "PAPI") return;
    const idx = sess.currentIdx;
    sess.answers[idx] = choice;
    DISCStorage.saveDraftTest(sess);
    renderTestRunner();

    const autoAdv = $("papi-autoadvance-chk").checked;
    if (autoAdv && idx < PAPI_QUESTIONS.length - 1) {
      setTimeout(() => {
        if (state.testSession && state.testSession.currentIdx === idx && state.currentView === "test") {
          state.testSession.currentIdx += 1;
          DISCStorage.saveDraftTest(state.testSession);
          renderTestRunner();
        }
      }, 170);
    }
  }

  function pickCfitAnswer(letter) {
    const sess = state.testSession;
    if (!sess || sess.testType !== "CFIT") return;
    const sub = CFIT_SUBTESTS[sess.cfitSubIdx];
    const idx = sess.currentIdx;

    if (sub.pickCount === 2) {
      const cur = Array.isArray(sess.answers[sub.id][idx]) ? sess.answers[sub.id][idx].slice() : [];
      const pos = cur.indexOf(letter);
      if (pos >= 0) {
        cur.splice(pos, 1);
      } else {
        if (cur.length >= 2) cur.shift();
        cur.push(letter);
      }
      sess.answers[sub.id][idx] = cur;
    } else {
      sess.answers[sub.id][idx] = letter;
    }

    DISCStorage.saveDraftTest(sess);
    renderTestRunner();
  }

  async function submitTestAssessment(forceSubmit = false) {
    const sess = state.testSession;
    if (!sess) return;
    const t = sess.testType;

    if (t === "PAPI") {
      const firstEmpty = sess.answers.findIndex((a) => a !== "A" && a !== "B");
      if (firstEmpty !== -1) {
        sess.currentIdx = firstEmpty;
        renderTestRunner();
        showToast(`Soal nomor ${firstEmpty + 1} belum dijawab.`, "error");
        return;
      }
    } else if (t === "DISC") {
      const firstIncomplete = sess.answers.findIndex((a) => a.most === null || a.least === null);
      if (firstIncomplete !== -1) {
        sess.currentIdx = firstIncomplete;
        renderTestRunner();
        showToast(`Soal nomor ${firstIncomplete + 1} belum lengkap (harus pilih 1 P dan 1 K).`, "error");
        return;
      }
    } else if (t === "CFIT" && !forceSubmit) {
      const sub = CFIT_SUBTESTS[sess.cfitSubIdx];
      const subAns = sess.answers[sub.id];
      const unans =
        sub.pickCount === 2
          ? subAns.filter((a) => !Array.isArray(a) || a.length < 2).length
          : subAns.filter((a) => !a).length;
      if (unans > 0 && !confirm(`Masih ada ${unans} soal di ${sub.shortTitle} yang belum dijawab lengkap. Yakin ingin mengakhiri dan mengirim tes CFIT sekarang?`)) {
        return;
      }
    }

    const submitBtn = $("btn-submit-test");
    const earlyBtn = $("btn-submit-test-early");
    setButtonLoading(submitBtn, true, "Mengirim ke server...");
    setButtonLoading(earlyBtn, true, "Mengirim ke server...");

    try {
      const scoreData =
        t === "PAPI"
          ? PAPIEngine.scorePapiAssessment(sess.answers)
          : t === "CFIT"
            ? CFITEngine.scoreCfitAssessment(sess.answers)
            : DISCEngine.scoreDiscAssessment(sess.answers);
      const durationSeconds = Math.max(1, Math.round((Date.now() - sess.startedAt) / 1000));

      const res = await DISCStorage.submitResultToServer({
        submissionId: sess.submissionId || DISCStorage.generateId("sub"),
        testType: t,
        inviteCode: sess.invite.code || "",
        candidateName: sess.candidate.candidateName,
        candidateEmail: sess.candidate.candidateEmail,
        candidatePhone: sess.candidate.candidatePhone,
        position: sess.candidate.position,
        education: sess.candidate.education,
        durationSeconds,
        tabSwitches: sess.tabSwitches,
        completedAt: new Date().toISOString(),
        answers: sess.answers,
        scoreData
      });

      const record = res.record;
      let nextInfo = null;
      if (t === "DISC" && (sess.invite.testType === "BOTH" || sess.invite.testType === "ALL")) {
        nextInfo = {
          nextTest: "PAPI",
          candidate: { ...sess.candidate },
          invite: { ...sess.invite, testType: sess.invite.testType === "ALL" ? "ALL_PAPI" : "PAPI" }
        };
      } else if (t === "PAPI" && sess.invite.testType === "ALL_PAPI") {
        nextInfo = {
          nextTest: "CFIT",
          candidate: { ...sess.candidate },
          invite: { ...sess.invite, testType: "CFIT" }
        };
      }
      state.lastNextTestInfo = nextInfo;

      DISCStorage.clearDraftTest();
      stopTimer();
      state.lastSubmittedRecord = record;
      state.lastShowResultToCandidate = sess.invite.showResultToCandidate !== false;
      state.testSession = null;
      state.activeInvite = null;

      switchView("result");
      renderCandidateResultView();
      const label = t === "PAPI" ? "PAPI Kostick" : t === "CFIT" ? "CFIT Skala 3" : "DISC";
      if (res.queued) {
        showToast("Koneksi terputus. Hasil disimpan sementara & dapat dikirim ulang dari Portal.", "error");
      } else if (res.duplicate) {
        showToast(`Hasil ${label} sudah tercatat sebelumnya (tidak dibuat ganda).`, "success");
      } else {
        showToast(`Tes ${label} berhasil dikirim dan tersimpan di Google Sheets!`, "success");
      }
    } catch (err) {
      showToast(err.message || "Gagal menyimpan hasil tes ke server.", "error");
    } finally {
      setButtonLoading(submitBtn, false);
      setButtonLoading(earlyBtn, false);
    }
  }

  // REPORT RENDERERS
  function renderFullDiscReportHtml(record, options = {}) {
    const { showHrActions = false } = options;
    const sd = record.scoreData;
    const prof = sd.profile;
    const { DIMS, DIM_META } = DISCEngine;

    const g1Svg = DISCEngine.renderDiscGraphSvg(sd.graphs.most, {
      title: "Graph 1 — MOST (Public / Mask Self)",
      subtitle: `Pola Publik: ${sd.patterns.public.displayCode} • Gaya kerja yang ditampilkan`,
      lineColor: "#2563eb"
    });
    const g2Svg = DISCEngine.renderDiscGraphSvg(sd.graphs.least, {
      title: "Graph 2 — LEAST (Core / Private Self)",
      subtitle: `Pola Alami: ${sd.patterns.core.displayCode} • Perilaku alami di bawah tekanan`,
      lineColor: "#059669"
    });
    const g3Svg = DISCEngine.renderDiscGraphSvg(sd.graphs.change, {
      title: "Graph 3 — CHANGE (Perceived / Mirror)",
      subtitle: `Profil Utama: ${sd.patterns.change.displayCode} • Proyeksi diri saat ini`,
      lineColor: "#0f172a"
    });

    const matrixRows = DIMS.map((d) => {
      const m = DIM_META[d];
      return `
        <tr>
          <td><strong style="color:${m.color}">${d}</strong> — ${m.name} (${m.label})</td>
          <td>${sd.raw.most[d]}</td>
          <td>${sd.graphs.most[d] > 0 ? "+" : ""}${sd.graphs.most[d].toFixed(1)} (S${sd.segments.most[d]})</td>
          <td>${sd.raw.least[d]}</td>
          <td>${sd.graphs.least[d] > 0 ? "+" : ""}${sd.graphs.least[d].toFixed(1)} (S${sd.segments.least[d]})</td>
          <td>${sd.raw.change[d] > 0 ? "+" : ""}${sd.raw.change[d]}</td>
          <td><strong>${sd.graphs.change[d] > 0 ? "+" : ""}${sd.graphs.change[d].toFixed(1)}</strong> (S${sd.segments.change[d]})</td>
        </tr>
      `;
    }).join("");

    const adaptationList = sd.adaptation.details.length
      ? `<ul>${sd.adaptation.details.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>`
      : `<p>Tidak terdapat pergeseran dimensi yang ekstrem antara perilaku publik (Most) dan karakter alami (Least).</p>`;

    return `
      <div class="report-document">
        <div class="card-header" style="border-bottom: 1px solid var(--border); padding-bottom: 1rem;">
          <div>
            <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--primary); letter-spacing: 0.05em;">
              Laporan Hasil Asesmen Psikotes DISC &bull; ${escapeHtml(record.companyName || "")}
            </div>
            <h2 style="margin: 0.2rem 0 0.25rem; font-size: 1.4rem;">${escapeHtml(record.candidateName)}</h2>
            <div style="font-size: 0.87rem; color: var(--text-muted);">
              Posisi: <strong>${escapeHtml(record.position)}</strong>
              ${record.education ? ` &bull; Pendidikan: ${escapeHtml(record.education)}` : ""}
              ${record.candidateEmail ? ` &bull; ${escapeHtml(record.candidateEmail)}` : ""}
              ${record.candidatePhone ? ` &bull; ${escapeHtml(record.candidatePhone)}` : ""}
            </div>
          </div>
          <div style="text-align: right; font-size: 0.82rem; color: var(--text-light);">
            <div>Selesai: <strong>${formatDate(record.completedAt)}</strong></div>
            <div>Durasi: <strong>${formatDuration(record.durationSeconds)}</strong> &bull;
              Pindah Tab: <strong style="color:${record.tabSwitches > 2 ? "var(--danger)" : "inherit"}">${record.tabSwitches || 0}x</strong>
            </div>
            ${showHrActions ? `<div style="margin-top:0.3rem;">${hrStatusBadge(record.hrStatus)}</div>` : ""}
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:1rem; align-items:center; justify-content:space-between; background: var(--surface-muted); padding: 1.1rem 1.25rem; border-radius: var(--radius-sm); margin-bottom: 1rem;">
          <div>
            <div style="font-size: 0.78rem; font-weight: 700; color: var(--text-light); text-transform: uppercase;">Profil Kepribadian Utama (Graph 3: Change)</div>
            <div style="display:flex; align-items:center; gap:0.6rem; margin-top: 0.25rem; flex-wrap:wrap;">
              <span style="font-size: 1.45rem; font-weight: 800; color: var(--text);">${escapeHtml(sd.patterns.change.displayCode)}</span>
              <span style="font-size: 1.05rem; font-weight: 700; color: var(--primary);">${escapeHtml(prof.title)}</span>
            </div>
            <div style="font-size: 0.88rem; color: var(--text-muted); margin-top: 0.2rem;">${escapeHtml(prof.tagline)}</div>
          </div>
          <div style="display:flex; gap: 0.65rem; flex-wrap:wrap;">
            <div style="background:#fff; border:1px solid var(--border); padding:0.45rem 0.75rem; border-radius:8px; font-size:0.8rem;">
              <div style="color:var(--text-light);">Publik (Mask)</div>
              <strong>${escapeHtml(sd.patterns.public.displayCode)}</strong>
            </div>
            <div style="background:#fff; border:1px solid var(--border); padding:0.45rem 0.75rem; border-radius:8px; font-size:0.8rem;">
              <div style="color:var(--text-light);">Alami (Core)</div>
              <strong>${escapeHtml(sd.patterns.core.displayCode)}</strong>
            </div>
            <div style="background:#fff; border:1px solid var(--border); padding:0.45rem 0.75rem; border-radius:8px; font-size:0.8rem;">
              <div style="color:var(--text-light);">Tingkat Adaptasi</div>
              <span class="badge ${sd.adaptation.badgeClass}">${escapeHtml(sd.adaptation.level)}</span>
            </div>
          </div>
        </div>

        ${
          sd.patterns.change.isTightPattern
            ? `<div class="alert alert-warn"><strong>Catatan Validitas Profil:</strong> Skor keempat dimensi berada sangat dekat dengan garis tengah (Tight/Flat Pattern). Disarankan konfirmasi melalui wawancara perilaku (BEI).</div>`
            : ""
        }

        <div class="charts-grid">${g1Svg}${g2Svg}${g3Svg}</div>

        <div class="data-table-wrap" style="margin-bottom: 1.25rem;">
          <table class="score-matrix">
            <thead>
              <tr>
                <th rowspan="2" style="text-align:left;">Dimensi DISC</th>
                <th colspan="2">Graph 1: Most (Public)</th>
                <th colspan="2">Graph 2: Least (Core)</th>
                <th colspan="2">Graph 3: Change (Utama)</th>
              </tr>
              <tr>
                <th>Raw (M)</th>
                <th>Skor / Segmen</th>
                <th>Raw (L)</th>
                <th>Skor / Segmen</th>
                <th>M - L</th>
                <th>Skor / Segmen</th>
              </tr>
            </thead>
            <tbody>${matrixRows}</tbody>
          </table>
        </div>

        <div class="report-box" style="margin-bottom: 1rem;">
          <h4>Ringkasan Karakter &amp; Pola Perilaku</h4>
          <p>${escapeHtml(prof.summary)}</p>
        </div>

        <div class="report-sections">
          <div class="report-box">
            <h4>Kekuatan Utama</h4>
            <ul>${prof.strengths.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
          </div>
          <div class="report-box">
            <h4>Area Pengembangan (Watch-outs)</h4>
            <ul>${prof.watchouts.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
          </div>
          <div class="report-box">
            <h4>Cara Komunikasi Efektif</h4>
            <p>${escapeHtml(prof.communication)}</p>
          </div>
          <div class="report-box">
            <h4>Lingkungan Kerja Ideal &amp; Motivator</h4>
            <p><strong>Lingkungan:</strong> ${escapeHtml(prof.idealEnvironment)}</p>
            <p style="margin-top:0.45rem;"><strong>Pendorong Motivasi:</strong> ${escapeHtml(prof.motivators)}</p>
          </div>
          <div class="report-box">
            <h4>Perilaku di Bawah Tekanan</h4>
            <p>${escapeHtml(prof.underPressure)}</p>
            <hr style="border:none; border-top:1px solid var(--border); margin:0.65rem 0;" />
            <div style="font-size:0.84rem; color:var(--text-muted);">
              <strong>Analisis Adaptasi (Mask vs Core):</strong> ${escapeHtml(sd.adaptation.note)}
            </div>
            <div style="margin-top:0.4rem;">${adaptationList}</div>
          </div>
          <div class="report-box">
            <h4>Rekomendasi Kecocokan Posisi Kerja</h4>
            <ul>${prof.recommendedRoles.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
          </div>
        </div>
      </div>
    `;
  }

  function renderFullPapiReportHtml(record, options = {}) {
    const { showHrActions = false } = options;
    const sd = record.scoreData;
    const syn = sd.synthesis;
    const wheelSvg = PAPIEngine.renderPapiWheelSvg(sd.scores);

    const areaCardsHtml = sd.areas
      .map((area) => {
        const pct = Math.round((area.avg / 9) * 100);
        const pills = area.dims
          .map((code) => {
            const d = sd.details[code];
            return `<span class="badge ${d.band.badge}" style="margin-right:0.25rem;">${code}: ${d.score}</span>`;
          })
          .join("");
        return `
          <div style="margin-bottom:0.8rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.84rem; font-weight:700; margin-bottom:0.25rem;">
              <span style="color:${area.color};">${escapeHtml(area.name)}</span>
              <span>Rata-rata: ${area.avg}/9</span>
            </div>
            <div class="progress-bar" style="height:8px; margin-bottom:0.35rem;">
              <div style="width:${pct}%; height:100%; background:${area.color};"></div>
            </div>
            <div>${pills}</div>
          </div>
        `;
      })
      .join("");

    const detailRows = sd.areas
      .map((area) => {
        return area.dims
          .map((code, idx) => {
            const d = sd.details[code];
            return `
              <tr>
                ${
                  idx === 0
                    ? `<td rowspan="${area.dims.length}" style="font-weight:700; color:${area.color}; vertical-align:top; background:#fafafa;">${escapeHtml(area.name)}</td>`
                    : ""
                }
                <td><strong>${code}</strong> (${d.meta.type})</td>
                <td>
                  <div style="font-weight:600;">${escapeHtml(d.meta.label)}</div>
                  <div style="font-size:0.76rem; color:var(--text-light);">${escapeHtml(d.meta.name)}</div>
                </td>
                <td style="text-align:center;">
                  <strong style="font-size:1rem;">${d.score}</strong>/9
                  <div style="margin-top:0.2rem;"><span class="badge ${d.band.badge}">${d.band.label}</span></div>
                </td>
                <td style="font-size:0.84rem; color:var(--text-muted);">${escapeHtml(d.interpretation)}</td>
              </tr>
            `;
          })
          .join("");
      })
      .join("");

    return `
      <div class="report-document">
        <div class="card-header" style="border-bottom: 1px solid var(--border); padding-bottom: 1rem;">
          <div>
            <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--primary); letter-spacing: 0.05em;">
              Laporan Hasil Psikotes PAPI Kostick &bull; ${escapeHtml(record.companyName || "")}
            </div>
            <h2 style="margin: 0.2rem 0 0.25rem; font-size: 1.4rem;">${escapeHtml(record.candidateName)}</h2>
            <div style="font-size: 0.87rem; color: var(--text-muted);">
              Posisi: <strong>${escapeHtml(record.position)}</strong>
              ${record.education ? ` &bull; Pendidikan: ${escapeHtml(record.education)}` : ""}
              ${record.candidateEmail ? ` &bull; ${escapeHtml(record.candidateEmail)}` : ""}
              ${record.candidatePhone ? ` &bull; ${escapeHtml(record.candidatePhone)}` : ""}
            </div>
          </div>
          <div style="text-align: right; font-size: 0.82rem; color: var(--text-light);">
            <div>Selesai: <strong>${formatDate(record.completedAt)}</strong></div>
            <div>Durasi: <strong>${formatDuration(record.durationSeconds)}</strong> &bull;
              Pindah Tab: <strong style="color:${record.tabSwitches > 2 ? "var(--danger)" : "inherit"}">${record.tabSwitches || 0}x</strong>
            </div>
            ${showHrActions ? `<div style="margin-top:0.3rem;">${hrStatusBadge(record.hrStatus)}</div>` : ""}
          </div>
        </div>

        <div style="background: var(--surface-muted); padding: 1.1rem 1.25rem; border-radius: var(--radius-sm); margin-bottom: 1rem;">
          <div style="font-size: 0.78rem; font-weight: 700; color: var(--text-light); text-transform: uppercase;">Kecenderungan Paling Menonjol</div>
          <div style="font-size: 1.12rem; font-weight: 800; color: var(--text); margin-top: 0.2rem;">${escapeHtml(syn.headline)}</div>
          <div style="display:flex; flex-wrap:wrap; gap:0.4rem; margin-top:0.5rem;">
            ${syn.topDims.map((d) => `<span class="badge badge-green">Tinggi ${d.code}: ${d.meta.label} (${d.val}/9)</span>`).join("")}
            ${syn.lowDims.map((d) => `<span class="badge badge-slate">Rendah ${d.code}: ${d.meta.label} (${d.val}/9)</span>`).join("")}
          </div>
        </div>

        <div class="papi-report-top">
          ${wheelSvg}
          <div class="report-box">
            <h4>Profil 7 Aspek Kerja PAPI Kostick</h4>
            ${areaCardsHtml}
          </div>
        </div>

        <div class="report-sections" style="margin-bottom: 1.25rem;">
          <div class="report-box">
            <h4>Ringkasan Dinamika Kerja Kandidat</h4>
            <ul>${syn.traits.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
          </div>
          <div class="report-box">
            <h4>Rekomendasi Kecocokan Posisi Kerja</h4>
            <ul>${syn.recommendedRoles.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
          </div>
        </div>

        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Aspek Kerja</th>
                <th>Kode</th>
                <th>Dimensi</th>
                <th style="text-align:center;">Skor &amp; Kategori</th>
                <th>Interpretasi Perilaku Kerja</th>
              </tr>
            </thead>
            <tbody>${detailRows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFullCfitReportHtml(record, options = {}) {
    const { showHrActions = false } = options;
    const sd = record.scoreData;
    const chartSvg = CFITEngine.renderCfitChartSvg(sd.subResults);

    const subDesc = {
      series: "Penalaran sekuensial, mengidentifikasi pola perubahan & proyeksi tren.",
      classification: "Abstraksi konsep, mengelompokkan pola yang setara dan memisahkan anomali.",
      matrices: "Penalaran analogi figural dan hubungan logis multi-dimensi.",
      conditions: "Ketelitian analisis kondisi ruang dan kendala topologi."
    };

    const subRows = sd.subResults
      .map(
        (sr) => `
      <tr>
        <td><strong>${escapeHtml(sr.title)}</strong></td>
        <td style="font-size:0.84rem; color:var(--text-muted);">${escapeHtml(subDesc[sr.id] || "")}</td>
        <td style="text-align:center;">${sr.attempted}/${sr.max}</td>
        <td style="text-align:center;"><strong>${sr.correct}/${sr.max}</strong> (${sr.pct}%)</td>
      </tr>
    `
      )
      .join("");

    return `
      <div class="report-document">
        <div class="card-header" style="border-bottom: 1px solid var(--border); padding-bottom: 1rem;">
          <div>
            <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--primary); letter-spacing: 0.05em;">
              Laporan Hasil Asesmen Kognitif CFIT (Skala 3) &bull; ${escapeHtml(record.companyName || "")}
            </div>
            <h2 style="margin: 0.2rem 0 0.25rem; font-size: 1.4rem;">${escapeHtml(record.candidateName)}</h2>
            <div style="font-size: 0.87rem; color: var(--text-muted);">
              Posisi: <strong>${escapeHtml(record.position)}</strong>
              ${record.education ? ` &bull; Pendidikan: ${escapeHtml(record.education)}` : ""}
              ${record.candidateEmail ? ` &bull; ${escapeHtml(record.candidateEmail)}` : ""}
              ${record.candidatePhone ? ` &bull; ${escapeHtml(record.candidatePhone)}` : ""}
            </div>
          </div>
          <div style="text-align: right; font-size: 0.82rem; color: var(--text-light);">
            <div>Selesai: <strong>${formatDate(record.completedAt)}</strong></div>
            <div>Durasi Total: <strong>${formatDuration(record.durationSeconds)}</strong> &bull;
              Pindah Tab: <strong style="color:${record.tabSwitches > 2 ? "var(--danger)" : "inherit"}">${record.tabSwitches || 0}x</strong>
            </div>
            ${showHrActions ? `<div style="margin-top:0.3rem;">${hrStatusBadge(record.hrStatus)}</div>` : ""}
          </div>
        </div>

        <div class="stats-grid" style="margin-top:0.5rem;">
          <div class="stat-card" style="background: var(--primary-soft); border-color: #bfdbfe;">
            <div class="stat-label">Estimasi Skor IQ</div>
            <div class="stat-value" style="color: var(--primary);">${sd.iq}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Klasifikasi</div>
            <div style="margin-top:0.4rem;"><span class="badge ${sd.classification.badge}">${escapeHtml(sd.classification.label)}</span></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Skor Mentah Total</div>
            <div class="stat-value">${sd.rawTotal} <span style="font-size:1rem; color:var(--text-light);">/ ${sd.totalQuestions}</span></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Persentil Estimasi</div>
            <div class="stat-value">P${sd.percentile}</div>
          </div>
        </div>

        <div style="margin: 1rem 0;">${chartSvg}</div>

        <div class="data-table-wrap" style="margin-bottom: 1.25rem;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Subtes CFIT</th>
                <th>Aspek Kognitif yang Diukur</th>
                <th style="text-align:center;">Terjawab</th>
                <th style="text-align:center;">Benar &amp; Akurasi</th>
              </tr>
            </thead>
            <tbody>${subRows}</tbody>
          </table>
        </div>

        <div class="report-sections">
          <div class="report-box">
            <h4>Analisis Kapasitas Kognitif</h4>
            <ul>${sd.cognitive.insights.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>
          </div>
          <div class="report-box">
            <h4>Rekomendasi Level &amp; Posisi Kerja</h4>
            <ul>${sd.cognitive.recommendedRoles.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
          </div>
        </div>

        <div class="alert alert-info" style="margin-top: 1rem; margin-bottom:0; font-size:0.82rem;">
          <strong>Catatan Psikometri:</strong> Skor IQ di atas merupakan estimasi berbasis norma referensi CFIT Skala 3 (SD = 16) menggunakan 50 butir figural internal untuk keperluan <em>screening</em> awal HRD. Keputusan seleksi posisi strategis disarankan tetap dilengkapi wawancara teknis/perilaku.
        </div>
      </div>
    `;
  }

  function renderFullReportHtml(record, options = {}) {
    if (record.testType === "PAPI") return renderFullPapiReportHtml(record, options);
    if (record.testType === "CFIT") return renderFullCfitReportHtml(record, options);
    return renderFullDiscReportHtml(record, options);
  }

  function renderCandidateResultView() {
    const rec = state.lastSubmittedRecord;
    if (!rec) return;
    const container = $("result-view-body");
    const portableCode = DISCStorage.encodePortableResult(rec);
    const nextInfo = state.lastNextTestInfo;

    const nextBanner = nextInfo
      ? `
      <div class="card card-compact no-print" style="margin-bottom: 1.25rem; border-color: #34d399; background: #ecfdf5;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap;">
          <div>
            <div style="font-weight:800; color:#065f46; font-size:1rem;">
              ${nextInfo.nextTest === "PAPI" ? "Bagian 1 (DISC) Selesai — Lanjut ke Bagian 2: PAPI Kostick" : "Bagian 2 (PAPI Kostick) Selesai — Lanjut ke Bagian 3: Tes IQ CFIT"}
            </div>
            <div style="font-size:0.85rem; color:#047857;">
              Undangan Anda mencakup beberapa tes berurutan. Simpan/salin kode hasil di bawah jika diminta HRD, lalu klik tombol di samping untuk melanjutkan.
            </div>
          </div>
          <button type="button" class="btn btn-success" id="btn-start-next-pkg">
            Lanjut ke ${nextInfo.nextTest === "PAPI" ? "PAPI Kostick (90 Soal)" : "Tes IQ CFIT (4 Subtes)"} &rarr;
          </button>
        </div>
      </div>
    `
      : "";

    const portablePanel = `
      <div class="card card-compact no-print" style="margin-bottom: 1.25rem; border-color: #bfdbfe; background: #f8fafc;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; flex-wrap:wrap;">
          <div style="flex:1; min-width: 240px;">
            <div style="font-weight:700; font-size:0.95rem; margin-bottom:0.25rem;">Kirim Hasil ke HRD (Jika Mengerjakan di Perangkat Berbeda)</div>
            <div style="font-size:0.84rem; color:var(--text-muted); margin-bottom:0.6rem;">
              Salin <strong>Kode Hasil Tes</strong> atau unduh file <code>.json</code> di bawah lalu kirim ke HRD melalui WhatsApp/Email.
            </div>
            <div class="code-box" id="portable-result-code">${escapeHtml(portableCode)}</div>
          </div>
          <div style="display:flex; flex-direction:column; gap:0.5rem;">
            <button type="button" class="btn btn-primary btn-sm" id="btn-copy-portable-code">Salin Kode Hasil</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-download-result-json">Unduh File (.json)</button>
            ${
              state.lastShowResultToCandidate
                ? '<button type="button" class="btn btn-secondary btn-sm" id="btn-print-candidate-report">Cetak / Simpan PDF</button>'
                : ""
            }
          </div>
        </div>
      </div>
    `;

    const testLabel =
      rec.testType === "PAPI"
        ? "PAPI Kostick (90 soal)"
        : rec.testType === "CFIT"
          ? "CFIT Skala 3 (4 subtes)"
          : "DISC (24 kelompok)";

    if (!state.lastShowResultToCandidate) {
      container.innerHTML = `
        ${nextBanner}
        <div class="card" style="text-align:center; padding: 2.25rem 1.5rem; margin-bottom: 1.25rem;">
          <span class="badge badge-green" style="margin-bottom:0.75rem;">Tes Selesai</span>
          <h2 style="margin:0 0 0.5rem;">Terima Kasih, ${escapeHtml(rec.candidateName)}!</h2>
          <p style="color:var(--text-muted); max-width: 580px; margin: 0 auto;">
            Seluruh jawaban psikotes <strong>${testLabel}</strong> Anda telah direkam pada ${formatDate(rec.completedAt)}.
            Sesuai pengaturan undangan HRD, laporan analisis terperinci hanya dapat dilihat oleh tim HRD.
          </p>
        </div>
        ${portablePanel}
      `;
    } else {
      container.innerHTML = `
        ${nextBanner}
        ${portablePanel}
        <div class="card">
          ${renderFullReportHtml(rec)}
        </div>
      `;
    }

    $("btn-copy-portable-code").onclick = () => copyText(portableCode, "Kode hasil tes berhasil disalin.");
    $("btn-download-result-json").onclick = () => {
      const safeName = rec.candidateName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const prefix = rec.testType === "PAPI" ? "papi" : rec.testType === "CFIT" ? "cfit" : "disc";
      downloadFile(`hasil-${prefix}-${safeName}.json`, JSON.stringify(rec, null, 2));
    };
    const printBtn = $("btn-print-candidate-report");
    if (printBtn) printBtn.onclick = () => window.print();

    const nextBtn = $("btn-start-next-pkg");
    if (nextBtn && nextInfo) {
      nextBtn.onclick = () => {
        state.lastNextTestInfo = null;
        launchTestSession(nextInfo.nextTest, nextInfo.candidate, nextInfo.invite);
      };
    }
  }

  // HRD DASHBOARD
  function renderHrdView() {
    if (!state.hrUnlocked) {
      $("hrd-lock-screen").classList.remove("hidden");
      $("hrd-dashboard-main").classList.add("hidden");
      return;
    }

    $("hrd-lock-screen").classList.add("hidden");
    $("hrd-dashboard-main").classList.remove("hidden");

    const results = DISCStorage.getResults();
    const invites = DISCStorage.getInvitations();

    $("stat-total-results").textContent = results.length;
    $("stat-pending-invites").textContent = invites.filter((i) => i.status === "Menunggu").length;

    const dimCounts = { D: 0, I: 0, S: 0, C: 0 };
    let discCount = 0;
    let totalDur = 0;
    results.forEach((r) => {
      if (r.testType === "DISC") {
        const p = r.scoreData?.patterns?.change?.primaryDim;
        if (p && dimCounts[p] !== undefined) {
          dimCounts[p]++;
          discCount++;
        }
      }
      totalDur += r.durationSeconds || 0;
    });

    const topDim = Object.entries(dimCounts).sort((a, b) => b[1] - a[1])[0];
    $("stat-top-dim").textContent = discCount ? `${topDim[0]} (${topDim[1]} org)` : "-";
    $("stat-avg-duration").textContent = results.length ? formatDuration(totalDur / results.length) : "-";

    document.querySelectorAll("[data-hr-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.hrTab === state.hrTab);
    });
    ["results", "integrated", "invites", "analytics", "settings"].forEach((t) => {
      $(`hr-tab-${t}`).classList.toggle("hidden", state.hrTab !== t);
    });

    if (state.hrTab === "results") renderHrdResultsTab(results);
    if (state.hrTab === "integrated") renderHrdIntegratedTab(results);
    if (state.hrTab === "invites") renderHrdInvitesTab(invites);
    if (state.hrTab === "analytics") renderHrdAnalyticsTab(discCount, dimCounts);
    if (state.hrTab === "settings") renderHrdSettingsTab();
  }

  function renderHrdResultsTab(results) {
    const query = ($("hr-search-input").value || "").toLowerCase().trim();
    const filterType = $("hr-filter-test-type").value;
    const filterDim = $("hr-filter-dim").value;
    const filterStatus = $("hr-filter-status").value;

    const filtered = results.filter((r) => {
      const matchText =
        !query ||
        r.candidateName.toLowerCase().includes(query) ||
        r.position.toLowerCase().includes(query) ||
        (r.candidateEmail || "").toLowerCase().includes(query);
      const matchType = !filterType || r.testType === filterType;
      const code = r.testType === "DISC" ? r.scoreData?.patterns?.change?.displayCode || "" : "";
      const matchDim = !filterDim || (r.testType === "DISC" && code.startsWith(filterDim));
      const matchStatus = !filterStatus || r.hrStatus === filterStatus;
      return matchText && matchType && matchDim && matchStatus;
    });

    const tbody = $("hr-results-tbody");
    if (!filtered.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding: 2rem; color: var(--text-light);">
            ${
              results.length
                ? "Tidak ada kandidat yang cocok dengan filter pencarian."
                : 'Belum ada data hasil tes kandidat. Klik <strong>"Muat Data Contoh"</strong> untuk melihat demo laporan DISC, PAPI Kostick &amp; CFIT.'
            }
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map((r) => {
        let profileCell = "";
        if (r.testType === "PAPI") {
          profileCell = `
            <div style="font-weight:700; font-size:0.84rem;">${escapeHtml(r.scoreData.synthesis.summaryBadge)}</div>
            <div style="font-size:0.75rem; color:var(--text-light);">${escapeHtml(r.scoreData.synthesis.headline)}</div>
          `;
        } else if (r.testType === "CFIT") {
          profileCell = `
            <div style="display:flex; align-items:center; gap:0.4rem;">
              <span class="badge ${r.scoreData.classification.badge}">IQ ${r.scoreData.iq}</span>
              <span style="font-size:0.8rem; font-weight:600;">${r.scoreData.rawTotal}/50</span>
            </div>
            <div style="font-size:0.74rem; color:var(--text-light); margin-top:0.15rem;">${escapeHtml(r.scoreData.classification.label)} (P${r.scoreData.percentile})</div>
          `;
        } else {
          const sd = r.scoreData;
          profileCell = `
            <div style="display:flex; align-items:center; gap:0.4rem;">
              ${dimBadgeHtml(sd.patterns.change.displayCode)}
              <span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(sd.profile.title.split("(")[0].trim())}</span>
            </div>
            <div style="font-size:0.74rem; color:var(--text-light); margin-top:0.15rem;">
              Publik: ${escapeHtml(sd.patterns.public.displayCode)} &bull; Alami: ${escapeHtml(sd.patterns.core.displayCode)}
            </div>
          `;
        }

        return `
          <tr>
            <td>
              <div style="font-weight:700;">${escapeHtml(r.candidateName)}</div>
              <div style="font-size:0.78rem; color:var(--text-light);">${escapeHtml(r.candidateEmail || r.candidatePhone || "-")}</div>
            </td>
            <td>${testTypeBadgeHtml(r.testType)}</td>
            <td>${escapeHtml(r.position)}</td>
            <td>${profileCell}</td>
            <td style="font-size:0.82rem;">
              <div>${formatDate(r.completedAt)}</div>
              <div style="color:var(--text-light);">Durasi ${formatDuration(r.durationSeconds)} &bull; Tab ${r.tabSwitches || 0}x</div>
            </td>
            <td>
              <select class="hr-status-select" data-result-id="${r.id}" style="padding:0.35rem 0.5rem; font-size:0.82rem;">
                ${["Baru", "Shortlist", "Interview", "Diterima", "Ditolak"]
                  .map((st) => `<option value="${st}" ${r.hrStatus === st ? "selected" : ""}>${st}</option>`)
                  .join("")}
              </select>
            </td>
            <td>
              <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" data-open-report="${r.id}">Lihat Laporan</button>
                <button type="button" class="btn btn-danger btn-sm" data-delete-result="${r.id}">Hapus</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderHrdInvitesTab(invites) {
    const tbody = $("hr-invites-tbody");
    if (!invites.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding: 1.75rem; color: var(--text-light);">
            Belum ada undangan dibuat. Gunakan formulir di atas untuk membuat link undangan kandidat.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = invites
      .map(
        (inv) => `
      <tr>
        <td><code>${escapeHtml(inv.code)}</code></td>
        <td>${testTypeBadgeHtml(inv.testType || "DISC")}</td>
        <td>
          <div style="font-weight:700;">${escapeHtml(inv.candidateName)}</div>
          <div style="font-size:0.78rem; color:var(--text-light);">${escapeHtml(inv.candidateEmail || "-")}</div>
        </td>
        <td>${escapeHtml(inv.position)}</td>
        <td style="font-size:0.82rem;">
          ${inv.testType === "CFIT" ? "12.5 mnt (4 Subtes)" : inv.durationMinutes > 0 ? `${inv.durationMinutes} mnt` : "Fleksibel"} &bull;
          ${inv.showResultToCandidate ? "Hasil Tampil" : "Hasil Khusus HRD"}
        </td>
        <td>
          <span class="badge ${inv.status === "Selesai" ? "badge-green" : "badge-amber"}">${escapeHtml(inv.status)}</span>
        </td>
        <td>
          <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-copy-invite="${inv.id}">Salin Link</button>
            <button type="button" class="btn btn-secondary btn-sm" data-edit-invite="${inv.id}">Ubah</button>
            <button type="button" class="btn btn-ghost btn-sm" data-open-invite="${inv.id}">Buka Tes</button>
            <button type="button" class="btn btn-danger btn-sm" data-delete-invite="${inv.id}">Hapus</button>
          </div>
        </td>
      </tr>
    `
      )
      .join("");
  }

  function renderHrdAnalyticsTab(discCount, dimCounts) {
    const total = discCount || 1;
    $("hr-analytics-bars").innerHTML = DISCEngine.DIMS.map((d) => {
      const m = DISCEngine.DIM_META[d];
      const count = dimCounts[d] || 0;
      const pct = Math.round((count / total) * 100);
      return `
        <div style="margin-bottom: 0.85rem;">
          <div style="display:flex; justify-content:space-between; font-size:0.86rem; font-weight:600; margin-bottom:0.25rem;">
            <span><strong style="color:${m.color}">${d}</strong> — ${m.name} (${m.label})</span>
            <span>${count} kandidat (${discCount ? pct : 0}%)</span>
          </div>
          <div class="progress-bar" style="height: 12px;">
            <div style="width:${discCount ? pct : 0}%; height:100%; background:${m.color}; border-radius:999px;"></div>
          </div>
        </div>
      `;
    }).join("");
  }

  function renderHrdSettingsTab() {
    const s = DISCStorage.getSettings();
    $("set-company-name").value = s.companyName;
    $("set-default-duration").value = s.defaultDurationMinutes;
    $("set-default-papi-duration").value = s.defaultPapiDurationMinutes;
    $("set-default-show-result").checked = Boolean(s.defaultShowResultToCandidate);
    $("set-allow-open-access").checked = s.allowOpenAccess !== false;
    $("set-pin-current").value = "";
    $("set-pin-new").value = "";
    $("set-pin-confirm").value = "";
  }

  function renderHrdIntegratedTab(results) {
    // Kelompokkan kandidat berdasarkan nama (case-insensitive) atau email
    const groupsMap = new Map();
    results.forEach((r) => {
      const key = (r.candidateEmail || r.candidateName || r.id).trim().toLowerCase();
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          candidateName: r.candidateName,
          position: r.position,
          DISC: null,
          PAPI: null,
          CFIT: null
        });
      }
      const g = groupsMap.get(key);
      if (!g[r.testType]) g[r.testType] = r;
    });

    const multiGroups = Array.from(groupsMap.values()).filter((g) => {
      const count = [g.DISC, g.PAPI, g.CFIT].filter(Boolean).length;
      return count >= 2;
    });

    const tbody = $("hr-integrated-groups-tbody");
    if (!multiGroups.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" style="text-align:center; padding: 1.5rem; color: var(--text-light);">
            Belum ada kandidat dengan minimal 2 jenis tes berbeda. Klik <strong>"Muat Data Contoh"</strong> di tab Hasil Kandidat untuk melihat contoh kandidat paket lengkap 3 tes (<strong>Arif Nugroho</strong>), atau gunakan penyusun manual di bawah.
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = multiGroups
        .map((g) => {
          const badges = [
            g.DISC ? `<span class="badge badge-slate">DISC (${escapeHtml(g.DISC.scoreData.patterns.change.displayCode)})</span>` : '<span class="badge" style="opacity:0.4;">DISC -</span>',
            g.PAPI ? `<span class="badge badge-blue">PAPI (${escapeHtml(g.PAPI.scoreData.synthesis.summaryBadge)})</span>` : '<span class="badge" style="opacity:0.4;">PAPI -</span>',
            g.CFIT ? `<span class="badge badge-amber">CFIT (IQ ${g.CFIT.scoreData.iq})</span>` : '<span class="badge" style="opacity:0.4;">CFIT -</span>'
          ].join(" ");
          return `
            <tr>
              <td><strong>${escapeHtml(g.candidateName)}</strong></td>
              <td>${escapeHtml(g.position)}</td>
              <td><div style="display:flex; gap:0.35rem; flex-wrap:wrap;">${badges}</div></td>
              <td>
                <button type="button" class="btn btn-primary btn-sm"
                  data-open-integrated="1"
                  data-disc-id="${g.DISC ? g.DISC.id : ""}"
                  data-papi-id="${g.PAPI ? g.PAPI.id : ""}"
                  data-cfit-id="${g.CFIT ? g.CFIT.id : ""}">
                  Buka Laporan Terpadu
                </button>
              </td>
            </tr>
          `;
        })
        .join("");
    }

    const fillSelect = (selId, type, labelFn) => {
      const items = results.filter((r) => r.testType === type);
      const opts = ['<option value="">-- Tidak disertakan --</option>'].concat(
        items.map((r) => `<option value="${r.id}">${escapeHtml(r.candidateName)} (${escapeHtml(r.position)}) — ${escapeHtml(labelFn(r))}</option>`)
      );
      $(selId).innerHTML = opts.join("");
    };

    fillSelect("int-sel-disc", "DISC", (r) => r.scoreData.patterns.change.displayCode);
    fillSelect("int-sel-papi", "PAPI", (r) => r.scoreData.synthesis.summaryBadge);
    fillSelect("int-sel-cfit", "CFIT", (r) => `IQ ${r.scoreData.iq}`);
  }

  function openIntegratedReportModal(discId, papiId, cfitId) {
    const all = DISCStorage.getResults();
    const discRec = discId ? all.find((r) => r.id === discId) : null;
    const papiRec = papiId ? all.find((r) => r.id === papiId) : null;
    const cfitRec = cfitId ? all.find((r) => r.id === cfitId) : null;

    if (!discRec && !papiRec && !cfitRec) {
      showToast("Pilih minimal satu hasil tes untuk menyusun laporan terpadu.", "error");
      return;
    }

    state.modalResultId = null;
    $("modal-hr-eval-box").classList.add("hidden");
    $("modal-report-content").innerHTML = IntegratedReportEngine.renderIntegratedReportHtml(discRec, papiRec, cfitRec);
    $("report-modal").classList.remove("hidden");
  }

  function openReportModal(resultId) {
    const rec = DISCStorage.getResults().find((r) => r.id === resultId);
    if (!rec) return;
    state.modalResultId = resultId;
    $("modal-hr-eval-box").classList.remove("hidden");
    $("modal-report-content").innerHTML = renderFullReportHtml(rec, { showHrActions: true });
    $("modal-hr-status").value = rec.hrStatus || "Baru";
    $("modal-hr-notes").value = rec.hrNotes || "";
    $("report-modal").classList.remove("hidden");
  }

  function closeReportModal() {
    state.modalResultId = null;
    $("report-modal").classList.add("hidden");
  }

  async function init() {
    await DISCStorage.loadPublicConfig();
    updateBrandHeader();
    renderPortalView();
    await checkUrlInvite();

    const hasSession = await DISCStorage.checkHrdSession();
    if (hasSession) {
      try {
        await DISCStorage.loadHrdBootstrap();
        state.hrUnlocked = true;
      } catch (_) {
        state.hrUnlocked = false;
      }
    }

    $("btn-retry-pending").onclick = async () => {
      const btn = $("btn-retry-pending");
      setButtonLoading(btn, true, "Mengirim ulang...");
      try {
        const res = await DISCStorage.flushPendingSubmissions();
        renderPortalView();
        if (res.sent > 0) showToast(`${res.sent} hasil berhasil dikirim ke Google Sheets!`, "success");
        if (res.failed > 0) showToast(`${res.failed} hasil masih gagal dikirim. Periksa koneksi internet.`, "error");
      } finally {
        setButtonLoading(btn, false);
      }
    };

    $("brand-home").onclick = () => switchView("portal");
    $("nav-btn-portal").onclick = () => switchView("portal");
    $("nav-btn-hrd").onclick = () => switchView("hrd");

    document.querySelectorAll("[data-select-test]").forEach((btn) => {
      btn.onclick = () => {
        state.selectedPortalTest = btn.dataset.selectTest;
        renderPortalView();
      };
    });

    $("btn-apply-invite").onclick = applyInviteCodeInput;
    $("portal-candidate-form").onsubmit = startTestFromPortal;
    $("btn-resume-draft").onclick = resumeDraftTest;
    $("btn-discard-draft").onclick = () => {
      DISCStorage.clearDraftTest();
      renderPortalView();
      showToast("Progres tes sebelumnya dihapus.");
    };

    // Runner events
    $("question-items-body").onclick = handleDiscQuestionClick;
    $("papi-choices-container").onclick = (e) => {
      const btn = e.target.closest("[data-papi-pick]");
      if (btn) pickPapiAnswer(btn.dataset.papiPick);
    };
    $("cfit-options-grid").onclick = (e) => {
      const btn = e.target.closest("[data-cfit-pick]");
      if (btn) pickCfitAnswer(btn.dataset.cfitPick);
    };

    $("question-nav-dots").onclick = (e) => {
      const btn = e.target.closest("button[data-jump]");
      if (!btn || !state.testSession) return;
      state.testSession.currentIdx = Number(btn.dataset.jump);
      DISCStorage.saveDraftTest(state.testSession);
      renderTestRunner();
    };

    $("btn-prev-q").onclick = () => {
      if (state.testSession && state.testSession.currentIdx > 0) {
        state.testSession.currentIdx--;
        DISCStorage.saveDraftTest(state.testSession);
        renderTestRunner();
      }
    };

    $("btn-next-q").onclick = () => {
      const sess = state.testSession;
      if (!sess) return;

      if (sess.testType === "CFIT") {
        const sub = CFIT_SUBTESTS[sess.cfitSubIdx];
        if (sess.currentIdx < sub.items.length - 1) {
          sess.currentIdx++;
          DISCStorage.saveDraftTest(sess);
          renderTestRunner();
        }
        return;
      }

      const isPapi = sess.testType === "PAPI";
      const total = isPapi ? PAPI_QUESTIONS.length : DISC_QUESTIONS.length;
      const ans = sess.answers[sess.currentIdx];

      if (isPapi) {
        if (ans !== "A" && ans !== "B") {
          showToast("Pilih pernyataan A atau B sebelum lanjut.", "error");
          return;
        }
      } else {
        if (ans.most === null || ans.least === null) {
          showToast("Pilih 1 Paling (P) dan 1 Kurang (K) sebelum lanjut.", "error");
          return;
        }
      }
      if (sess.currentIdx < total - 1) {
        sess.currentIdx++;
        DISCStorage.saveDraftTest(sess);
        renderTestRunner();
      }
    };

    $("btn-cfit-next-subtest").onclick = () => {
      const sess = state.testSession;
      if (!sess || sess.testType !== "CFIT") return;
      const sub = CFIT_SUBTESTS[sess.cfitSubIdx];
      const subAns = sess.answers[sub.id];
      const unans =
        sub.pickCount === 2
          ? subAns.filter((a) => !Array.isArray(a) || a.length < 2).length
          : subAns.filter((a) => !a).length;
      if (unans > 0 && !confirm(`Masih ada ${unans} soal di ${sub.shortTitle} yang belum dijawab lengkap. Lanjut ke subtes berikutnya? (Anda tidak bisa kembali ke subtes ini)`)) {
        return;
      }
      advanceCfitSubtest();
    };

    $("btn-submit-test").onclick = () => submitTestAssessment(false);
    $("btn-submit-test-early").onclick = () => submitTestAssessment(false);

    document.addEventListener("keydown", (e) => {
      if (state.currentView !== "test" || !state.testSession || state.testSession.testType !== "PAPI") return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === "a") pickPapiAnswer("A");
      else if (k === "b") pickPapiAnswer("B");
      else if (e.key === "ArrowLeft") $("btn-prev-q").click();
      else if (e.key === "ArrowRight") $("btn-next-q").click();
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && state.currentView === "test" && state.testSession) {
        state.testSession.tabSwitches = (state.testSession.tabSwitches || 0) + 1;
        DISCStorage.saveDraftTest(state.testSession);
      }
    });

    // HRD Auth
    $("hrd-login-form").onsubmit = async (e) => {
      e.preventDefault();
      const pin = $("hrd-pin-input").value.trim();
      const btn = $("btn-hrd-login");
      setButtonLoading(btn, true, "Memverifikasi...");
      try {
        await DISCStorage.loginHrd(pin);
        await DISCStorage.loadHrdBootstrap();
        state.hrUnlocked = true;
        $("hrd-pin-input").value = "";
        updateBrandHeader();
        renderHrdView();
        showToast("Berhasil masuk ke Dashboard HRD.", "success");
      } catch (err) {
        showToast(err.message || "PIN HRD salah.", "error");
      } finally {
        setButtonLoading(btn, false);
      }
    };
    $("btn-hrd-lock").onclick = async () => {
      try {
        await DISCStorage.logoutHrd();
      } catch (_) {
        // tetap logout lokal
      }
      state.hrUnlocked = false;
      renderHrdView();
      showToast("Sesi HRD telah dikunci.");
    };

    document.querySelectorAll("[data-hr-tab]").forEach((btn) => {
      btn.onclick = () => {
        state.hrTab = btn.dataset.hrTab;
        renderHrdView();
      };
    });

    $("hr-search-input").oninput = () => renderHrdResultsTab(DISCStorage.getResults());
    $("hr-filter-test-type").onchange = () => renderHrdResultsTab(DISCStorage.getResults());
    $("hr-filter-dim").onchange = () => renderHrdResultsTab(DISCStorage.getResults());
    $("hr-filter-status").onchange = () => renderHrdResultsTab(DISCStorage.getResults());

    $("hr-results-tbody").onclick = async (e) => {
      const openBtn = e.target.closest("[data-open-report]");
      if (openBtn) return openReportModal(openBtn.dataset.openReport);

      const delBtn = e.target.closest("[data-delete-result]");
      if (delBtn && confirm("Hapus data hasil tes kandidat ini dari Google Sheets?")) {
        setButtonLoading(delBtn, true, "Menghapus...");
        try {
          await DISCStorage.deleteResult(delBtn.dataset.deleteResult);
          renderHrdView();
          showToast("Hasil kandidat berhasil dihapus.", "success");
        } catch (err) {
          showToast(err.message || "Gagal menghapus hasil kandidat.", "error");
          setButtonLoading(delBtn, false);
        }
      }
    };

    $("hr-results-tbody").onchange = async (e) => {
      const sel = e.target.closest(".hr-status-select");
      if (sel) {
        sel.disabled = true;
        try {
          await DISCStorage.updateEvaluation(sel.dataset.resultId, { hrStatus: sel.value });
          showToast(`Status disimpan: ${sel.value}.`, "success");
        } catch (err) {
          showToast(err.message || "Gagal menyimpan status.", "error");
          await DISCStorage.loadHrdBootstrap().catch(() => {});
          renderHrdView();
        } finally {
          sel.disabled = false;
        }
      }
    };

    $("btn-seed-samples").onclick = async () => {
      const btn = $("btn-seed-samples");
      setButtonLoading(btn, true, "Memuat...");
      try {
        await DISCStorage.seedSampleData();
        renderHrdView();
        showToast("Data contoh paket lengkap (Arif Nugroho) tersimpan di Google Sheets.", "success");
      } catch (err) {
        showToast(err.message || "Gagal memuat data contoh.", "error");
      } finally {
        setButtonLoading(btn, false);
      }
    };

    $("btn-export-csv").onclick = () => {
      const csv = DISCStorage.exportAllCsv();
      downloadFile(`rekap-psikotes-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv;charset=utf-8;");
      showToast("File CSV rekap hasil berhasil diunduh.", "success");
    };

    $("btn-open-import-modal").onclick = () => {
      $("import-text-input").value = "";
      $("import-modal").classList.remove("hidden");
    };
    $("btn-close-import-modal").onclick = () => $("import-modal").classList.add("hidden");
    $("import-file-input").onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        $("import-text-input").value = reader.result;
      };
      reader.readAsText(file);
    };
    $("btn-submit-import").onclick = async () => {
      const btn = $("btn-submit-import");
      setButtonLoading(btn, true, "Mengimpor...");
      try {
        const res = await DISCStorage.importPortableResult($("import-text-input").value);
        $("import-modal").classList.add("hidden");
        renderHrdView();
        showToast(
          res.importedCount
            ? `${res.importedCount} data hasil berhasil diimpor ke Google Sheets.`
            : `Hasil tes ${res.candidateName} berhasil diimpor.`,
          "success"
        );
      } catch (err) {
        showToast(err.message || "Gagal mengimpor data.", "error");
      } finally {
        setButtonLoading(btn, false);
      }
    };

    $("inv-test-type").onchange = () => {
      const t = $("inv-test-type").value;
      const s = DISCStorage.getSettings();
      $("inv-duration").value = t === "PAPI" ? s.defaultPapiDurationMinutes : t === "CFIT" ? 13 : s.defaultDurationMinutes;
    };

    $("hr-create-invite-form").onsubmit = async (e) => {
      e.preventDefault();
      const name = $("inv-cand-name").value.trim();
      const email = $("inv-cand-email").value.trim();
      const pos = $("inv-cand-pos").value.trim();
      const testType = $("inv-test-type").value;
      const dur = Number($("inv-duration").value || 0);
      const showRes = $("inv-show-result").checked;

      if (!name || !pos) {
        showToast("Nama kandidat dan posisi wajib diisi.", "error");
        return;
      }

      const btn = e.target.querySelector("button[type='submit']");
      setButtonLoading(btn, true, "Menyimpan...");
      try {
        const inv = await DISCStorage.createInvitation({
          testType,
          candidateName: name,
          candidateEmail: email,
          position: pos,
          durationMinutes: dur,
          showResultToCandidate: showRes
        });

        $("hr-create-invite-form").reset();
        $("inv-test-type").value = "DISC";
        $("inv-duration").value = DISCStorage.getSettings().defaultDurationMinutes;
        $("inv-show-result").checked = DISCStorage.getSettings().defaultShowResultToCandidate;
        renderHrdView();
        copyText(buildInviteUrl(inv), `Undangan ${inv.code} (${testType}) tersimpan & link disalin!`);
      } catch (err) {
        showToast(err.message || "Gagal membuat undangan.", "error");
      } finally {
        setButtonLoading(btn, false);
      }
    };

    $("hr-invites-tbody").onclick = async (e) => {
      const copyBtn = e.target.closest("[data-copy-invite]");
      if (copyBtn) {
        const inv = DISCStorage.getInvitations().find((i) => i.id === copyBtn.dataset.copyInvite);
        if (inv) copyText(buildInviteUrl(inv), `Link undangan ${inv.code} disalin!`);
        return;
      }
      const editBtn = e.target.closest("[data-edit-invite]");
      if (editBtn) {
        const inv = DISCStorage.getInvitations().find((i) => i.id === editBtn.dataset.editInvite);
        if (!inv) return;
        $("edit-inv-id").value = inv.id;
        $("edit-inv-updated-at").value = inv.updatedAt || "";
        $("edit-inv-name").value = inv.candidateName || "";
        $("edit-inv-email").value = inv.candidateEmail || "";
        $("edit-inv-pos").value = inv.position || "";
        $("edit-inv-test-type").value = inv.testType || "DISC";
        $("edit-inv-duration").value = inv.durationMinutes ?? 15;
        $("edit-inv-status").value = inv.status || "Menunggu";
        $("edit-inv-show-result").checked = inv.showResultToCandidate !== false;
        $("edit-invite-modal").classList.remove("hidden");
        return;
      }
      const openBtn = e.target.closest("[data-open-invite]");
      if (openBtn) {
        const inv = DISCStorage.getInvitations().find((i) => i.id === openBtn.dataset.openInvite);
        if (inv) {
          state.activeInvite = inv;
          switchView("portal");
          showToast(`Membuka tes untuk undangan ${inv.code}.`);
        }
        return;
      }
      const delBtn = e.target.closest("[data-delete-invite]");
      if (delBtn && confirm("Hapus undangan ini dari Google Sheets?")) {
        setButtonLoading(delBtn, true, "Menghapus...");
        try {
          await DISCStorage.deleteInvitation(delBtn.dataset.deleteInvite);
          renderHrdView();
          showToast("Undangan dihapus.", "success");
        } catch (err) {
          showToast(err.message || "Gagal menghapus undangan.", "error");
          setButtonLoading(delBtn, false);
        }
      }
    };

    $("btn-close-edit-invite-modal").onclick = () => $("edit-invite-modal").classList.add("hidden");
    $("hr-edit-invite-form").onsubmit = async (e) => {
      e.preventDefault();
      const btn = $("btn-save-edit-invite");
      setButtonLoading(btn, true, "Menyimpan...");
      try {
        await DISCStorage.updateInvitation({
          id: $("edit-inv-id").value,
          expectedUpdatedAt: $("edit-inv-updated-at").value,
          candidateName: $("edit-inv-name").value.trim(),
          candidateEmail: $("edit-inv-email").value.trim(),
          position: $("edit-inv-pos").value.trim(),
          testType: $("edit-inv-test-type").value,
          durationMinutes: Number($("edit-inv-duration").value || 0),
          status: $("edit-inv-status").value,
          showResultToCandidate: $("edit-inv-show-result").checked
        });
        $("edit-invite-modal").classList.add("hidden");
        renderHrdView();
        showToast("Perubahan undangan disimpan ke Google Sheets.", "success");
      } catch (err) {
        showToast(err.message || "Gagal mengubah undangan.", "error");
        if (err.status === 409) {
          await DISCStorage.loadHrdBootstrap().catch(() => {});
          renderHrdView();
        }
      } finally {
        setButtonLoading(btn, false);
      }
    };

    $("btn-close-report-modal").onclick = closeReportModal;
    $("btn-print-modal-report").onclick = () => window.print();

    $("hr-integrated-groups-tbody").onclick = (e) => {
      const btn = e.target.closest("[data-open-integrated]");
      if (!btn) return;
      openIntegratedReportModal(btn.dataset.discId, btn.dataset.papiId, btn.dataset.cfitId);
    };

    $("hr-integrated-manual-form").onsubmit = (e) => {
      e.preventDefault();
      openIntegratedReportModal(
        $("int-sel-disc").value,
        $("int-sel-papi").value,
        $("int-sel-cfit").value
      );
    };
    $("btn-save-modal-meta").onclick = async () => {
      if (!state.modalResultId) return;
      const btn = $("btn-save-modal-meta");
      setButtonLoading(btn, true, "Menyimpan...");
      try {
        await DISCStorage.updateEvaluation(state.modalResultId, {
          hrStatus: $("modal-hr-status").value,
          hrNotes: $("modal-hr-notes").value.trim()
        });
        renderHrdView();
        showToast("Status & catatan HRD tersimpan di Google Sheets.", "success");
      } catch (err) {
        showToast(err.message || "Gagal menyimpan evaluasi.", "error");
      } finally {
        setButtonLoading(btn, false);
      }
    };

    $("hr-settings-form").onsubmit = async (e) => {
      e.preventDefault();
      const curPin = $("set-pin-current").value.trim();
      const newPin = $("set-pin-new").value.trim();
      const confPin = $("set-pin-confirm").value.trim();

      if (newPin || confPin) {
        if (!curPin) {
          showToast("Masukkan PIN saat ini untuk mengganti PIN.", "error");
          return;
        }
        if (newPin.length < 6) {
          showToast("PIN baru minimal 6 karakter.", "error");
          return;
        }
        if (newPin !== confPin) {
          showToast("Konfirmasi PIN baru tidak cocok.", "error");
          return;
        }
      }

      const btn = $("btn-save-settings");
      setButtonLoading(btn, true, "Menyimpan...");
      try {
        const res = await DISCStorage.saveSettings({
          companyName: $("set-company-name").value.trim() || "Perusahaan",
          defaultDurationMinutes: Number($("set-default-duration").value || 15),
          defaultPapiDurationMinutes: Number($("set-default-papi-duration").value || 25),
          defaultShowResultToCandidate: $("set-default-show-result").checked,
          allowOpenAccess: $("set-allow-open-access").checked,
          ...(newPin ? { currentPin: curPin, newPin } : {})
        });
        updateBrandHeader();
        renderHrdSettingsTab();
        showToast(
          res.pinChanged
            ? "Pengaturan & PIN baru tersimpan. Semua sesi lama otomatis dicabut."
            : "Pengaturan HRD tersimpan di Google Sheets.",
          "success"
        );
      } catch (err) {
        showToast(err.message || "Gagal menyimpan pengaturan.", "error");
        if (err.status === 409) {
          await DISCStorage.loadHrdBootstrap().catch(() => {});
          renderHrdSettingsTab();
        }
      } finally {
        setButtonLoading(btn, false);
      }
    };

    $("btn-backup-json").onclick = () => {
      const backup = {
        exportedAt: new Date().toISOString(),
        settings: DISCStorage.getSettings(),
        invitations: DISCStorage.getInvitations(),
        results: DISCStorage.getResults()
      };
      downloadFile(`backup-psikotes-hrd-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2));
      showToast("Backup JSON berhasil diunduh.", "success");
    };

    $("btn-migrate-local").onclick = async () => {
      const legacy = DISCStorage.readLegacyLocalData();
      if (!legacy.invitations.length && !legacy.results.length && !legacy.settings) {
        showToast("Tidak ditemukan data lama di localStorage browser ini.", "error");
        return;
      }
      if (!confirm(`Ditemukan ${legacy.invitations.length} undangan dan ${legacy.results.length} hasil tes di browser ini. Pindahkan sekarang ke Google Sheets?`)) {
        return;
      }
      const btn = $("btn-migrate-local");
      setButtonLoading(btn, true, "Memigrasi...");
      try {
        const res = await DISCStorage.migrateLegacyData(legacy);
        renderHrdView();
        showToast(`Migrasi selesai: ${res.migratedInv} undangan, ${res.migratedRes} hasil baru (${res.skippedRes} duplikat dilewati).`, "success");
      } catch (err) {
        showToast(err.message || "Gagal memigrasi data lama.", "error");
      } finally {
        setButtonLoading(btn, false);
      }
    };

    $("migrate-json-file").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const res = await DISCStorage.migrateLegacyData({
          invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
          results: Array.isArray(parsed.results) ? parsed.results : [],
          settings: parsed.settings || null
        });
        renderHrdView();
        showToast(`Migrasi JSON selesai: ${res.migratedInv} undangan, ${res.migratedRes} hasil (${res.skippedRes} dilewati).`, "success");
      } catch (err) {
        showToast(err.message || "File backup JSON tidak valid.", "error");
      } finally {
        e.target.value = "";
      }
    };
  }

  document.addEventListener("DOMContentLoaded", init);
})();
