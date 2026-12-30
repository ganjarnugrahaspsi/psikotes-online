/**
 * Mesin Skoring Psikotes DISC (24 Grup - Most / Least / Change)
 * Menghasilkan:
 * - Skor Mentah (Most, Least, Change)
 * - Skor Grafik (-8 s/d +8) & Segmen (1 s/d 7) untuk Graph 1, Graph 2, Graph 3
 * - Kode Profil Klasik, Analisis Adaptasi (Mask vs Core), & SVG Chart 3 Grafik
 */
(function () {
  const DIMS = ["D", "I", "S", "C"];

  const DIM_META = {
    D: { name: "Dominance", label: "Dominasi", color: "#dc2626", bg: "#fef2f2" },
    I: { name: "Influence", label: "Pengaruh", color: "#d97706", bg: "#fffbeb" },
    S: { name: "Steadiness", label: "Kestabilan", color: "#059669", bg: "#ecfdf5" },
    C: { name: "Compliance", label: "Ketelitian", color: "#2563eb", bg: "#eff6ff" }
  };

  /**
   * Titik jangkar norma empiris (raw -> nilai grafik -8..+8)
   * Graph 1 (Most / Mask): semakin besar raw Most, semakin tinggi nilai grafik.
   * Titik tengah (0) berada di kisaran rata-rata empiris pilihan Most (~5.5 - 6.5).
   */
  const NORM_MOST = {
    D: [[0, -8.0], [1, -6.5], [3, -4.0], [5, -1.2], [6, 0.2], [8, 2.5], [11, 5.2], [15, 7.2], [24, 8.0]],
    I: [[0, -8.0], [1, -6.5], [3, -3.8], [5, -1.0], [6, 0.4], [8, 2.6], [11, 5.2], [15, 7.2], [24, 8.0]],
    S: [[0, -8.0], [2, -6.0], [4, -3.2], [6, -0.3], [7, 1.0], [9, 3.2], [12, 5.6], [16, 7.4], [24, 8.0]],
    C: [[0, -8.0], [1, -6.5], [3, -4.0], [5, -1.0], [6, 0.3], [8, 2.6], [11, 5.3], [15, 7.2], [24, 8.0]]
  };

  /**
   * Graph 2 (Least / Core):
   * Pada pilihan Least (Kurang Menggambarkan), semakin KECIL skor mentah Least,
   * semakin TINGGI kecenderungan alami dimensi tersebut!
   */
  const NORM_LEAST = {
    D: [[0, 8.0], [2, 6.2], [4, 3.6], [6, 0.4], [7, -0.8], [9, -3.2], [12, -5.8], [16, -7.4], [24, -8.0]],
    I: [[0, 8.0], [2, 6.0], [4, 3.2], [6, 0.2], [7, -1.0], [9, -3.4], [12, -5.8], [16, -7.4], [24, -8.0]],
    S: [[0, 8.0], [1, 6.8], [3, 4.2], [5, 1.2], [6, -0.2], [8, -2.6], [11, -5.4], [15, -7.3], [24, -8.0]],
    C: [[0, 8.0], [2, 6.2], [4, 3.5], [6, 0.3], [7, -0.9], [9, -3.3], [12, -5.8], [16, -7.4], [24, -8.0]]
  };

  /**
   * Graph 3 (Change / Perceived = Most - Least):
   * Rentang -24 s/d +24. Nilai 0 berarti seimbang antara pilihan Most & Least.
   */
  const NORM_CHANGE = {
    D: [[-24, -8.0], [-14, -7.0], [-9, -5.2], [-5, -3.0], [-2, -1.2], [0, 0.0], [2, 1.2], [5, 3.0], [9, 5.2], [14, 7.0], [24, 8.0]],
    I: [[-24, -8.0], [-14, -7.0], [-9, -5.2], [-5, -3.0], [-2, -1.2], [0, 0.0], [2, 1.2], [5, 3.0], [9, 5.2], [14, 7.0], [24, 8.0]],
    S: [[-24, -8.0], [-14, -7.0], [-9, -5.2], [-5, -3.0], [-2, -1.2], [0, 0.0], [2, 1.2], [5, 3.0], [9, 5.2], [14, 7.0], [24, 8.0]],
    C: [[-24, -8.0], [-14, -7.0], [-9, -5.2], [-5, -3.0], [-2, -1.2], [0, 0.0], [2, 1.2], [5, 3.0], [9, 5.2], [14, 7.0], [24, 8.0]]
  };

  function interpolateNorm(rawVal, anchors) {
    if (rawVal <= anchors[0][0]) return anchors[0][1];
    for (let i = 1; i < anchors.length; i++) {
      const [x0, y0] = anchors[i - 1];
      const [x1, y1] = anchors[i];
      if (rawVal <= x1) {
        const ratio = (rawVal - x0) / (x1 - x0);
        return Number((y0 + ratio * (y1 - y0)).toFixed(2));
      }
    }
    return anchors[anchors.length - 1][1];
  }

  function toSegment(graphScore) {
    if (graphScore >= 5.0) return 7;
    if (graphScore >= 2.5) return 6;
    if (graphScore > 0.0) return 5;
    if (graphScore >= -2.0) return 4;
    if (graphScore >= -4.5) return 3;
    if (graphScore >= -6.5) return 2;
    return 1;
  }

  function toPercent(graphScore) {
    return Math.round(((graphScore + 8) / 16) * 100);
  }

  function detectPatternCode(graphScores) {
    const entries = DIMS.map((d) => ({ dim: d, val: graphScores[d] })).sort((a, b) => b.val - a.val);
    const maxVal = entries[0].val;
    const minVal = entries[3].val;

    // Deteksi pola datar (Tight / Balanced)
    if (maxVal - minVal <= 2.2 && maxVal <= 1.4 && minVal >= -1.4) {
      return {
        displayCode: "BALANCED",
        profileKey: "BALANCED",
        primaryDim: entries[0].dim,
        aboveMidline: entries.filter((e) => e.val > 0).map((e) => e.dim),
        isTightPattern: true
      };
    }

    const above = entries.filter((e) => e.val > 0);
    let code = "";

    if (above.length === 0) {
      code = entries[0].dim;
    } else if (above.length === 1) {
      code = above[0].dim;
    } else {
      // Ambil dimensi dominan di atas garis tengah; jika selisih ke-2 jauh dari ke-1 (>4.5 dan <1.0), cukup 1 huruf
      if (above[0].val - above[1].val >= 4.5 && above[1].val < 1.0) {
        code = above[0].dim;
      } else {
        code = above.slice(0, 3).map((e) => e.dim).join("");
      }
    }

    const twoLetter = code.length >= 2 ? code.slice(0, 2) : code;
    const profileKey = window.DISC_PROFILES[twoLetter]
      ? twoLetter
      : window.DISC_PROFILES[code[0]]
        ? code[0]
        : "BALANCED";

    return {
      displayCode: code,
      profileKey,
      primaryDim: entries[0].dim,
      aboveMidline: above.map((e) => e.dim),
      isTightPattern: false
    };
  }

  function analyzeAdaptation(mostScores, leastScores) {
    const shifts = DIMS.map((d) => {
      const diff = Number((mostScores[d] - leastScores[d]).toFixed(2));
      return { dim: d, diff, abs: Math.abs(diff) };
    }).sort((a, b) => b.abs - a.abs);

    const maxShift = shifts[0];
    const significant = shifts.filter((s) => s.abs >= 2.2);

    let level = "Selaras (Rendah)";
    let badgeClass = "badge-green";
    let note = "Perilaku kerja yang ditampilkan (Mask) selaras dengan karakter alami (Core). Kandidat cenderung nyaman menjadi diri sendiri dalam peran saat ini.";

    if (maxShift.abs >= 4.5 || significant.length >= 3) {
      level = "Adaptasi Tinggi (Perlu Dikonfirmasi)";
      badgeClass = "badge-amber";
      note = "Terdapat perbedaan mencolok antara tuntutan peran saat ini (Graph 1) dan kecenderungan alami (Graph 2). Disarankan menggali tingkat kenyamanan kerja kandidat saat wawancara.";
    } else if (significant.length >= 1) {
      level = "Penyesuaian Moderat";
      badgeClass = "badge-blue";
      note = "Kandidat melakukan penyesuaian perilaku yang wajar terhadap tuntutan lingkungan kerja.";
    }

    const details = significant.map((s) => {
      const dir = s.diff > 0 ? "meningkatkan" : "menahan/menurunkan";
      return `Cenderung ${dir} aspek ${DIM_META[s.dim].name} (${s.dim}) di hadapan lingkungan kerja (${s.diff > 0 ? "+" : ""}${s.diff}).`;
    });

    return { level, badgeClass, note, details, shifts };
  }

  function scoreDiscAssessment(answers, questions = window.DISC_QUESTIONS) {
    if (!Array.isArray(answers) || answers.length !== questions.length) {
      throw new Error(`Jumlah jawaban harus ${questions.length} grup soal.`);
    }

    const rawMost = { D: 0, I: 0, S: 0, C: 0 };
    const rawLeast = { D: 0, I: 0, S: 0, C: 0 };

    questions.forEach((q, idx) => {
      const ans = answers[idx];
      if (!ans || ans.most === null || ans.least === null || ans.most === undefined || ans.least === undefined) {
        throw new Error(`Soal nomor ${idx + 1} belum dijawab lengkap.`);
      }
      if (ans.most === ans.least) {
        throw new Error(`Soal nomor ${idx + 1}: pilihan Paling dan Kurang tidak boleh sama.`);
      }
      const mostItem = q.items[ans.most];
      const leastItem = q.items[ans.least];
      if (!mostItem || !leastItem) {
        throw new Error(`Jawaban soal nomor ${idx + 1} tidak valid.`);
      }
      rawMost[mostItem.dim] += 1;
      rawLeast[leastItem.dim] += 1;
    });

    const rawChange = {};
    const graph1 = {};
    const graph2 = {};
    const graph3 = {};
    const segments = { most: {}, least: {}, change: {} };
    const percent = { most: {}, least: {}, change: {} };

    DIMS.forEach((d) => {
      rawChange[d] = rawMost[d] - rawLeast[d];

      graph1[d] = interpolateNorm(rawMost[d], NORM_MOST[d]);
      graph2[d] = interpolateNorm(rawLeast[d], NORM_LEAST[d]);
      graph3[d] = interpolateNorm(rawChange[d], NORM_CHANGE[d]);

      segments.most[d] = toSegment(graph1[d]);
      segments.least[d] = toSegment(graph2[d]);
      segments.change[d] = toSegment(graph3[d]);

      percent.most[d] = toPercent(graph1[d]);
      percent.least[d] = toPercent(graph2[d]);
      percent.change[d] = toPercent(graph3[d]);
    });

    const patternPublic = detectPatternCode(graph1);
    const patternCore = detectPatternCode(graph2);
    const patternChange = detectPatternCode(graph3);

    const profile = window.DISC_PROFILES[patternChange.profileKey] || window.DISC_PROFILES.BALANCED;
    const adaptation = analyzeAdaptation(graph1, graph2);

    return {
      raw: { most: rawMost, least: rawLeast, change: rawChange },
      graphs: { most: graph1, least: graph2, change: graph3 },
      segments,
      percent,
      patterns: {
        public: patternPublic,
        core: patternCore,
        change: patternChange
      },
      profile,
      adaptation
    };
  }

  /**
   * Merender Grafik SVG DISC Standar (skala -8 s/d +8, segmen 1-7, garis tengah 0)
   */
  function renderDiscGraphSvg(graphScores, options = {}) {
    const title = options.title || "Grafik DISC";
    const subtitle = options.subtitle || "";
    const lineColor = options.lineColor || "#1e293b";
    const width = 320;
    const height = 270;
    const padLeft = 38;
    const padRight = 18;
    const padTop = 30;
    const padBottom = 38;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const yForVal = (val) => {
      const clamped = Math.max(-8, Math.min(8, val));
      return padTop + ((8 - clamped) / 16) * plotH;
    };

    const colX = DIMS.map((_, i) => padLeft + ((i + 0.5) / DIMS.length) * plotW);

    const gridLines = [8, 6, 4, 2, 0, -2, -4, -6, -8];
    const gridSvg = gridLines
      .map((val) => {
        const y = yForVal(val).toFixed(1);
        const isZero = val === 0;
        return `
          <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}"
            stroke="${isZero ? "#0f172a" : "#e2e8f0"}"
            stroke-width="${isZero ? "2" : "1"}"
            ${isZero ? "" : 'stroke-dasharray="3,3"'} />
          <text x="${padLeft - 8}" y="${Number(y) + 4}" text-anchor="end"
            font-size="10" font-weight="${isZero ? "700" : "500"}"
            fill="${isZero ? "#0f172a" : "#64748b"}">${val > 0 ? `+${val}` : val}</text>
        `;
      })
      .join("");

    // Zona highlight atas garis tengah (Area Tinggi)
    const zeroY = yForVal(0).toFixed(1);
    const highZoneHeight = (yForVal(0) - yForVal(8)).toFixed(1);

    const points = DIMS.map((d, i) => {
      const val = graphScores[d];
      return {
        dim: d,
        val,
        x: colX[i],
        y: yForVal(val),
        seg: toSegment(val)
      };
    });

    const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

    const colsSvg = points
      .map(
        (p) => `
      <line x1="${p.x.toFixed(1)}" y1="${padTop}" x2="${p.x.toFixed(1)}" y2="${padTop + plotH}"
        stroke="#f1f5f9" stroke-width="1" />
      <text x="${p.x.toFixed(1)}" y="${height - 14}" text-anchor="middle"
        font-size="14" font-weight="800" fill="${DIM_META[p.dim].color}">${p.dim}</text>
      <text x="${p.x.toFixed(1)}" y="${height - 2}" text-anchor="middle"
        font-size="9" font-weight="600" fill="#64748b">S${p.seg}</text>
    `
      )
      .join("");

    const dotsSvg = points
      .map((p) => {
        const labelY = p.val >= 6.4 ? p.y + 16 : p.y - 10;
        const valText = p.val > 0 ? `+${p.val.toFixed(1)}` : p.val.toFixed(1);
        return `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5.5"
          fill="${DIM_META[p.dim].color}" stroke="#ffffff" stroke-width="2" />
        <rect x="${(p.x - 17).toFixed(1)}" y="${(labelY - 10).toFixed(1)}" width="34" height="14" rx="4"
          fill="#ffffff" fill-opacity="0.92" stroke="#cbd5e1" stroke-width="0.7" />
        <text x="${p.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle"
          font-size="9.5" font-weight="700" fill="#0f172a">${valText}</text>
      `;
      })
      .join("");

    return `
      <div class="disc-chart-card">
        <div class="disc-chart-head">
          <div class="disc-chart-title">${title}</div>
          ${subtitle ? `<div class="disc-chart-sub">${subtitle}</div>` : ""}
        </div>
        <svg viewBox="0 0 ${width} ${height}" class="disc-chart-svg" role="img" aria-label="${title}">
          <rect x="${padLeft}" y="${padTop}" width="${plotW}" height="${highZoneHeight}" fill="#f8fafc" />
          <rect x="${padLeft}" y="${padTop}" width="${plotW}" height="${plotH}" fill="none" stroke="#cbd5e1" stroke-width="1" />
          ${colsSvg}
          ${gridSvg}
          <text x="${width - padRight - 4}" y="${padTop + 12}" text-anchor="end" font-size="9" font-weight="600" fill="#94a3b8">TINGGI</text>
          <text x="${width - padRight - 4}" y="${Number(zeroY) + 12}" text-anchor="end" font-size="9" font-weight="600" fill="#94a3b8">RENDAH</text>
          <polyline fill="none" stroke="${lineColor}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${polylinePoints}" />
          ${dotsSvg}
        </svg>
      </div>
    `;
  }

  /**
   * Enkode & Dekode Payload UTF-8 Aman ke Base64URL (untuk Link Undangan & Kode Hasil Lintas Perangkat)
   */
  function encodePayload(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodePayload(token) {
    const clean = token.trim().replace(/-/g, "+").replace(/_/g, "/");
    const padded = clean + "=".repeat((4 - (clean.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  window.DISCEngine = {
    DIMS,
    DIM_META,
    scoreDiscAssessment,
    renderDiscGraphSvg,
    encodePayload,
    decodePayload,
    toSegment
  };
})();
