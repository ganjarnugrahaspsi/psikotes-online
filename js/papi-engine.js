/**
 * Mesin Skoring & Psikogram Radar 20 Dimensi PAPI Kostick
 */
(function () {
  function getBand(score) {
    if (score >= 7) return { key: "high", label: "Tinggi (7–9)", badge: "badge-green" };
    if (score >= 4) return { key: "mid", label: "Sedang (4–6)", badge: "badge-blue" };
    return { key: "low", label: "Rendah (0–3)", badge: "badge-amber" };
  }

  function buildExecutiveSynthesis(scores) {
    const sorted = Object.entries(scores)
      .map(([code, val]) => ({ code, val, meta: window.PAPI_DIMENSIONS[code] }))
      .sort((a, b) => b.val - a.val);

    const topDims = sorted.slice(0, 4);
    const lowDims = sorted.slice(-3).reverse();

    const traits = [];
    const roles = new Set();

    // Kepemimpinan & Pengambilan Keputusan
    if (scores.L >= 7 || scores.P >= 7) {
      traits.push("Memiliki dorongan kuat untuk memimpin, mengarahkan orang lain, dan memegang kendali tim.");
      roles.add("Team Leader / Supervisor / Manager");
    } else if (scores.L <= 3 && scores.P <= 3) {
      traits.push("Lebih nyaman berkontribusi sebagai spesialis individu atau pendukung operasional tim daripada memimpin langsung.");
    }

    if (scores.I >= 7) {
      traits.push("Cepat dan tegas dalam mengambil keputusan pada situasi dinamis.");
    } else if (scores.I <= 3) {
      traits.push("Sangat berhati-hati dan membutuhkan analisis matang sebelum memutuskan.");
    }

    // Arah Kerja & Prestasi
    if (scores.G >= 7 || scores.A >= 7 || scores.N >= 7) {
      traits.push("Menunjukkan etos kerja keras, ambisi target tinggi, dan komitmen menuntaskan tugas.");
      if (scores.A >= 7) roles.add("Business Development / Sales / Project Lead");
    }

    // Gaya Kerja: Detail, Teratur, Konseptual
    if (scores.D >= 7 || scores.C >= 7) {
      traits.push("Sangat memperhatikan ketelitian detail, kerapian administrasi, dan keteraturan sistem kerja.");
      roles.add("Finance / Accounting / QA / Compliance");
    }
    if (scores.R >= 7) {
      traits.push("Berpikir konseptual, strategis, dan suka merancang perencanaan jangka panjang.");
      roles.add("Analyst / Corporate Planner / Strategist");
    }

    // Relasi Sosial
    if (scores.S >= 7 || scores.B >= 7 || scores.O >= 7) {
      traits.push("Memiliki kemampuan relasi sosial yang hangat, kooperatif, dan membangun kekompakan tim.");
      roles.add("HR / People Partner / Customer Success / PR");
    }

    // Aktivitas & Temperamen
    if (scores.T >= 7 || scores.V >= 7 || scores.Z >= 7) {
      traits.push("Energik, bertempo cepat, menyukai variasi tantangan baru, dan dinamis.");
      roles.add("Operations / Field Coordinator / Account Executive");
    }
    if (scores.E >= 7) {
      traits.push("Mampu menjaga kestabilan emosi dan ketenangan diri di bawah tekanan.");
    }
    if (scores.F >= 7 || scores.W >= 7) {
      traits.push("Loyal terhadap arahan atasan dan nyaman bekerja mengikuti SOP serta struktur aturan yang jelas.");
      roles.add("Administration / Back-Office / Operations Staff");
    }

    if (!traits.length) {
      traits.push("Menunjukkan profil keseimbangan adaptif di sebagian besar dimensi kerja tanpa kecenderungan ekstrem.");
    }
    if (!roles.size) {
      roles.add("Generalist / Project Coordinator / Staff Operasional");
    }

    const headline = `${topDims[0].meta.label} (${topDims[0].code}:${topDims[0].val}) & ${topDims[1].meta.label} (${topDims[1].code}:${topDims[1].val})`;
    const summaryBadge = topDims.slice(0, 3).map((d) => `${d.code}:${d.val}`).join(" • ");

    return {
      headline,
      summaryBadge,
      topDims,
      lowDims,
      traits,
      recommendedRoles: Array.from(roles).slice(0, 5)
    };
  }

  function scorePapiAssessment(answers, questions = window.PAPI_QUESTIONS) {
    if (!Array.isArray(answers) || answers.length !== questions.length) {
      throw new Error(`Jumlah jawaban PAPI Kostick harus ${questions.length} nomor.`);
    }

    const scores = {};
    window.PAPI_WHEEL_ORDER.forEach((d) => {
      scores[d] = 0;
    });

    questions.forEach((q, idx) => {
      const pick = answers[idx];
      if (pick !== "A" && pick !== "B") {
        throw new Error(`Soal PAPI nomor ${idx + 1} belum dijawab.`);
      }
      const chosenDim = pick === "A" ? q.a.dim : q.b.dim;
      scores[chosenDim] += 1;
    });

    const details = {};
    window.PAPI_WHEEL_ORDER.forEach((code) => {
      const val = scores[code];
      const meta = window.PAPI_DIMENSIONS[code];
      const band = getBand(val);
      details[code] = {
        code,
        score: val,
        band,
        meta,
        interpretation: meta[band.key]
      };
    });

    const areas = window.PAPI_AREAS.map((area) => {
      const sum = area.dims.reduce((acc, d) => acc + scores[d], 0);
      const avg = Number((sum / area.dims.length).toFixed(1));
      return { ...area, avg, sum };
    });

    const synthesis = buildExecutiveSynthesis(scores);

    return {
      scores,
      details,
      areas,
      synthesis
    };
  }

  /**
   * Merender Psikogram Lingkaran 20 Dimensi PAPI Kostick (SVG)
   */
  function renderPapiWheelSvg(scores) {
    const order = window.PAPI_WHEEL_ORDER;
    const n = order.length; // 20
    const size = 460;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = 160;
    const labelR = 194;
    const scoreR = 174;

    const polar = (idx, radius) => {
      const angle = ((idx / n) * Math.PI * 2) - Math.PI / 2;
      return {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        angle
      };
    };

    // Cincin skala 3, 6, 9 + 1..9 tipis
    const rings = [1, 2, 3, 4, 5, 6, 7, 8, 9]
      .map((v) => {
        const r = (v / 9) * maxR;
        const major = v === 3 || v === 6 || v === 9;
        return `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="${
          major ? "#cbd5e1" : "#f1f5f9"
        }" stroke-width="${major ? "1.3" : "0.9"}" ${v === 3 || v === 6 ? 'stroke-dasharray="3,3"' : ""} />`;
      })
      .join("");

    // Label angka cincin di sumbu atas
    const ringLabels = [3, 6, 9]
      .map((v) => {
        const y = cy - (v / 9) * maxR;
        return `<text x="${cx + 4}" y="${y + 3}" font-size="9" font-weight="700" fill="#64748b">${v}</text>`;
      })
      .join("");

    // Garis jari-jari & label 20 dimensi
    const areaColorMap = {};
    window.PAPI_AREAS.forEach((a) => {
      a.dims.forEach((d) => {
        areaColorMap[d] = a.color;
      });
    });

    const spokes = order
      .map((code, i) => {
        const outer = polar(i, maxR);
        const lbl = polar(i, labelR);
        const scPos = polar(i, scoreR);
        const val = scores[code] ?? 0;
        const color = areaColorMap[code] || "#0f172a";
        return `
          <line x1="${cx}" y1="${cy}" x2="${outer.x.toFixed(1)}" y2="${outer.y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" />
          <text x="${lbl.x.toFixed(1)}" y="${(lbl.y + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="${color}">${code}</text>
          <text x="${scPos.x.toFixed(1)}" y="${(scPos.y + 3).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#334155">${val}</text>
        `;
      })
      .join("");

    const polygonPoints = order
      .map((code, i) => {
        const val = Math.max(0, Math.min(9, scores[code] ?? 0));
        const r = (val / 9) * maxR;
        const p = polar(i, r);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(" ");

    const dots = order
      .map((code, i) => {
        const val = Math.max(0, Math.min(9, scores[code] ?? 0));
        const r = (val / 9) * maxR;
        const p = polar(i, r);
        const color = areaColorMap[code] || "#2563eb";
        return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${color}" stroke="#fff" stroke-width="1.5" />`;
      })
      .join("");

    return `
      <div class="disc-chart-card" style="display:flex; flex-direction:column; align-items:center;">
        <div class="disc-chart-head">
          <div class="disc-chart-title">Psikogram PAPI Kostick (20 Dimensi • Skala 0–9)</div>
          <div class="disc-chart-sub">Zona Luar (7–9): Kecenderungan Tinggi &bull; Zona Tengah (4–6): Moderat &bull; Zona Dalam (0–3): Rendah</div>
        </div>
        <svg viewBox="0 0 ${size} ${size}" style="width:100%; max-width:440px; height:auto;" role="img" aria-label="Psikogram PAPI Kostick">
          ${rings}
          ${spokes}
          <polygon points="${polygonPoints}" fill="rgba(37, 99, 235, 0.16)" stroke="#1d4ed8" stroke-width="2.4" stroke-linejoin="round" />
          ${dots}
          ${ringLabels}
        </svg>
      </div>
    `;
  }

  window.PAPIEngine = {
    scorePapiAssessment,
    renderPapiWheelSvg,
    getBand
  };
})();
