/**
 * Mesin Skoring & Konversi Norma CFIT (Culture Fair Intelligence Test — Skala 3 Adaptasi)
 */
(function () {
  // Tabel jangkar konversi Raw Score (0..50) -> IQ Estimasi (SD = 16, Mean = 100)
  const IQ_NORM_ANCHORS = [
    [0, 58],
    [6, 68],
    [12, 78],
    [16, 86],
    [20, 93],
    [24, 100],
    [28, 108],
    [32, 116],
    [36, 125],
    [40, 134],
    [44, 143],
    [48, 152],
    [50, 158]
  ];

  function rawToIq(rawTotal) {
    const r = Math.max(0, Math.min(50, rawTotal));
    for (let i = 1; i < IQ_NORM_ANCHORS.length; i++) {
      const [x0, y0] = IQ_NORM_ANCHORS[i - 1];
      const [x1, y1] = IQ_NORM_ANCHORS[i];
      if (r <= x1) {
        const ratio = (r - x0) / (x1 - x0);
        return Math.round(y0 + ratio * (y1 - y0));
      }
    }
    return 158;
  }

  function iqToPercentile(iq) {
    const z = (iq - 100) / 16;
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp((-z * z) / 2);
    const prob =
      d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    const cdf = z > 0 ? 1 - prob : prob;
    return Math.max(1, Math.min(99, Math.round(cdf * 100)));
  }

  function classifyIq(iq) {
    if (iq >= 130) return { label: "Sangat Superior (Very Superior)", badge: "badge-green" };
    if (iq >= 120) return { label: "Superior", badge: "badge-green" };
    if (iq >= 110) return { label: "Di Atas Rata-rata (High Average)", badge: "badge-blue" };
    if (iq >= 90) return { label: "Rata-rata (Average)", badge: "badge-slate" };
    if (iq >= 80) return { label: "Di Bawah Rata-rata (Low Average)", badge: "badge-amber" };
    return { label: "Di Bawah Batas Rata-rata", badge: "badge-red" };
  }

  function buildCognitiveNotes(iq, subResults) {
    const insights = [];
    if (iq >= 120) {
      insights.push("Kapasitas penalaran abstrak dan pemecahan masalah kompleks sangat kuat; cepat menangkap pola baru tanpa bergantung pada hafalan.");
    } else if (iq >= 110) {
      insights.push("Memiliki daya tangkap logika dan analisis non-verbal di atas rata-rata; cepat beradaptasi dengan sistem kerja baru.");
    } else if (iq >= 90) {
      insights.push("Kemampuan penalaran umum berada pada rentang rata-rata normal; efektif pada peran terstruktur dan operasional standar.");
    } else {
      insights.push("Membutuhkan panduan langkah demi langkah, pelatihan berulang, dan instruksi konkret dalam tugas baru.");
    }

    const sorted = subResults.slice().sort((a, b) => b.pct - a.pct);
    const strongest = sorted[0];
    const weakest = sorted[sorted.length - 1];

    const skillNames = {
      series: "penalaran sekuensial & proyeksi tren (Series)",
      classification: "abstraksi konsep & pengelompokan pola (Classification)",
      matrices: "analogi hubungan kompleks & sintesis visual (Matrices)",
      conditions: "ketelitian kondisi ruang & logika kendala (Conditions)"
    };

    insights.push(`Aspek kognitif paling menonjol: ${skillNames[strongest.id]} dengan akurasi ${strongest.pct}%.`);
    if (weakest.pct < strongest.pct - 20) {
      insights.push(`Area yang perlu diperhatikan: ${skillNames[weakest.id]} (${weakest.pct}%).`);
    }

    const roles = [];
    if (iq >= 120) {
      roles.push("Strategic Analyst / Management Trainee", "Data Scientist / Software Engineer / Systems Architect", "Managerial & Problem-Solving Roles");
    } else if (iq >= 108) {
      roles.push("Supervisor / Team Leader", "Business Analyst / Finance & Accounting", "Project Coordinator / QA Specialist");
    } else if (iq >= 90) {
      roles.push("Staff Operasional & Administrasi", "Customer Service / Sales Representative", "Teknisi / Pelaksana Lapangan");
    } else {
      roles.push("Posisi Operasional Rutin dengan SOP Terpandu", "Helper / Asisten Operasional");
    }

    return { insights, recommendedRoles: roles };
  }

  function scoreCfitAssessment(answersObj, subtests = window.CFIT_SUBTESTS) {
    const safeAnswers = answersObj || {};
    let rawTotal = 0;
    let totalQuestions = 0;

    const subResults = subtests.map((st) => {
      const userArr = Array.isArray(safeAnswers[st.id]) ? safeAnswers[st.id] : [];
      let correct = 0;
      let attempted = 0;

      st.items.forEach((item, idx) => {
        const pick = userArr[idx];
        if (st.pickCount === 2) {
          if (Array.isArray(pick) && pick.length > 0) attempted++;
          if (Array.isArray(pick) && pick.length === 2) {
            const pSorted = pick.slice().sort().join(",");
            const kSorted = item.answers.slice().sort().join(",");
            if (pSorted === kSorted) correct++;
          }
        } else {
          if (pick) attempted++;
          if (pick === item.answer) correct++;
        }
      });

      const max = st.items.length;
      rawTotal += correct;
      totalQuestions += max;
      return {
        id: st.id,
        number: st.number,
        title: st.shortTitle,
        correct,
        attempted,
        max,
        pct: Math.round((correct / max) * 100)
      };
    });

    const iq = rawToIq(rawTotal);
    const percentile = iqToPercentile(iq);
    const classification = classifyIq(iq);
    const cognitive = buildCognitiveNotes(iq, subResults);

    return {
      rawTotal,
      totalQuestions,
      iq,
      percentile,
      classification,
      subResults,
      cognitive
    };
  }

  function renderCfitChartSvg(subResults) {
    const width = 520;
    const height = 220;
    const padLeft = 148;
    const padRight = 56;
    const padTop = 22;
    const barW = width - padLeft - padRight;
    const rowH = 44;

    const colors = ["#2563eb", "#7c3aed", "#059669", "#d97706"];

    const bars = subResults
      .map((sr, i) => {
        const y = padTop + i * rowH;
        const w = Math.max(2, (sr.pct / 100) * barW);
        const col = colors[i % colors.length];
        return `
          <text x="${padLeft - 10}" y="${y + 18}" text-anchor="end" font-size="11.5" font-weight="700" fill="#0f172a">${sr.title}</text>
          <rect x="${padLeft}" y="${y + 4}" width="${barW}" height="20" rx="6" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="1" />
          <rect x="${padLeft}" y="${y + 4}" width="${w.toFixed(1)}" height="20" rx="6" fill="${col}" />
          <text x="${width - 8}" y="${y + 18}" text-anchor="end" font-size="11.5" font-weight="700" fill="#334155">${sr.correct}/${sr.max} (${sr.pct}%)</text>
        `;
      })
      .join("");

    return `
      <div class="disc-chart-card">
        <div class="disc-chart-head">
          <div class="disc-chart-title">Grafik Performa 4 Subtes CFIT Skala 3</div>
          <div class="disc-chart-sub">Akurasi dan jumlah jawaban benar per subtes (Total 50 soal)</div>
        </div>
        <svg viewBox="0 0 ${width} ${height}" style="width:100%; max-width:560px; height:auto; margin:0 auto; display:block;" role="img" aria-label="Grafik Subtes CFIT">
          ${bars}
        </svg>
      </div>
    `;
  }

  window.CFITEngine = {
    scoreCfitAssessment,
    renderCfitChartSvg,
    rawToIq,
    classifyIq
  };
})();
