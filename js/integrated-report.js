/**
 * Mesin Integrasi Hasil Psikotes DISC, PAPI Kostick, dan CFIT
 * Menghasilkan Laporan Interpretasi Karyawan Awal (Asesmen Terpadu HRD)
 */
(function () {
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normScore5(val) {
    const clamped = Math.max(1, Math.min(5, Math.round(val)));
    const labels = {
      5: { text: "Sangat Baik (5/5)", badge: "badge-green" },
      4: { text: "Baik (4/5)", badge: "badge-blue" },
      3: { text: "Cukup (3/5)", badge: "badge-slate" },
      2: { text: "Perlu Pengembangan (2/5)", badge: "badge-amber" },
      1: { text: "Perhatian Khusus (1/5)", badge: "badge-red" }
    };
    return { level: clamped, ...labels[clamped] };
  }

  function toFiveFromDisc(val) {
    // DISC graph -8..+8 -> 1..5
    return Math.max(1, Math.min(5, ((val + 8) / 16) * 4 + 1));
  }

  function toFiveFromPapi(val) {
    // PAPI 0..9 -> 1..5
    return Math.max(1, Math.min(5, (val / 9) * 4 + 1));
  }

  function toFiveFromIq(iq) {
    if (iq >= 125) return 5;
    if (iq >= 112) return 4;
    if (iq >= 95) return 3;
    if (iq >= 85) return 2;
    return 1;
  }

  function buildIntegratedAssessment(discRec, papiRec, cfitRec) {
    const dScores = discRec ? discRec.scoreData.graphs.change : null;
    const pScores = papiRec ? papiRec.scoreData.scores : null;
    const cData = cfitRec ? cfitRec.scoreData : null;

    // 1. Matriks 6 Pilar Kompetensi Karyawan Awal
    const competencies = [];

    // Pilar 1: Kapasitas Analitis & Pemecahan Masalah
    {
      const parts = [];
      const evidence = [];
      if (cData) {
        parts.push(toFiveFromIq(cData.iq) * 1.3);
        evidence.push(`CFIT IQ ${cData.iq} (${cData.classification.label})`);
      }
      if (dScores) {
        parts.push(toFiveFromDisc(dScores.C));
        evidence.push(`DISC Compliance ${dScores.C.toFixed(1)}`);
      }
      if (pScores) {
        parts.push((toFiveFromPapi(pScores.R) + toFiveFromPapi(pScores.D)) / 2);
        evidence.push(`PAPI Konseptual R:${pScores.R}/9 & Detail D:${pScores.D}/9`);
      }
      const avg = parts.length ? parts.reduce((a, b) => a + b, 0) / (parts.length + (cData ? 0.3 : 0)) : 3;
      competencies.push({
        name: "1. Kapasitas Analitis & Pemecahan Masalah",
        rating: normScore5(avg),
        evidence: evidence.join(" • "),
        note:
          avg >= 4
            ? "Cepat memahami masalah kompleks, logis, dan mampu merumuskan solusi berbasis data."
            : avg >= 3
              ? "Mampu menangani analisis operasional standar dengan panduan kerangka kerja yang jelas."
              : "Memerlukan arahan konkret, contoh nyata, dan pendampingan bertahap dalam tugas analitis."
      });
    }

    // Pilar 2: Kepemimpinan & Pengambilan Keputusan
    {
      const parts = [];
      const evidence = [];
      if (dScores) {
        parts.push(toFiveFromDisc(dScores.D));
        evidence.push(`DISC Dominance ${dScores.D.toFixed(1)}`);
      }
      if (pScores) {
        parts.push((toFiveFromPapi(pScores.L) + toFiveFromPapi(pScores.P) + toFiveFromPapi(pScores.I)) / 3);
        evidence.push(`PAPI L:${pScores.L}/9, P:${pScores.P}/9, I:${pScores.I}/9`);
      }
      if (cData) {
        parts.push(toFiveFromIq(cData.iq) * 0.85);
      }
      const avg = parts.length ? parts.reduce((a, b) => a + b, 0) / (parts.length - (cData ? 0.15 : 0)) : 3;
      competencies.push({
        name: "2. Kepemimpinan & Pengambilan Keputusan",
        rating: normScore5(avg),
        evidence: evidence.join(" • "),
        note:
          avg >= 4
            ? "Berani mengambil kendali, percaya diri mengarahkan tim, dan tegas dalam memutuskan."
            : avg >= 3
              ? "Dapat memimpin tim kecil atau proyek terarah dengan dukungan atasan."
              : "Lebih efektif sebagai kontributor spesialis/pelaksana dibanding pengambil keputusan utama."
      });
    }

    // Pilar 3: Ketekunan, Ketelitian & Kepatuhan SOP
    {
      const parts = [];
      const evidence = [];
      if (dScores) {
        parts.push((toFiveFromDisc(dScores.C) + toFiveFromDisc(dScores.S)) / 2);
        evidence.push(`DISC C:${dScores.C.toFixed(1)} & S:${dScores.S.toFixed(1)}`);
      }
      if (pScores) {
        parts.push((toFiveFromPapi(pScores.G) + toFiveFromPapi(pScores.N) + toFiveFromPapi(pScores.W) + toFiveFromPapi(pScores.D)) / 4);
        evidence.push(`PAPI G:${pScores.G}, N:${pScores.N}, W:${pScores.W}, D:${pScores.D}`);
      }
      const avg = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 3;
      competencies.push({
        name: "3. Ketekunan, Kualitas & Kepatuhan SOP",
        rating: normScore5(avg),
        evidence: evidence.join(" • "),
        note:
          avg >= 4
            ? "Sangat tekun, teliti terhadap standar mutu, dan konsisten mengikuti prosedur perusahaan."
            : avg >= 3
              ? "Menjaga ketelitian dan ketuntasan tugas secara memadai pada ritme kerja wajar."
              : "Cenderung fokus pada kecepatan/gambaran besar sehingga perlu kontrol ulang pada detail & SOP."
      });
    }

    // Pilar 4: Komunikasi, Kolaborasi & Relasi Tim
    {
      const parts = [];
      const evidence = [];
      if (dScores) {
        parts.push((toFiveFromDisc(dScores.I) + toFiveFromDisc(dScores.S)) / 2);
        evidence.push(`DISC I:${dScores.I.toFixed(1)} & S:${dScores.S.toFixed(1)}`);
      }
      if (pScores) {
        parts.push((toFiveFromPapi(pScores.S) + toFiveFromPapi(pScores.B) + toFiveFromPapi(pScores.O)) / 3);
        evidence.push(`PAPI Sosial S:${pScores.S}, B:${pScores.B}, O:${pScores.O}`);
      }
      const avg = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 3;
      competencies.push({
        name: "4. Komunikasi, Kolaborasi & Harmoni Tim",
        rating: normScore5(avg),
        evidence: evidence.join(" • "),
        note:
          avg >= 4
            ? "Komunikatif, mudah membangun kepercayaan rekan lintas divisi, dan suportif dalam tim."
            : avg >= 3
              ? "Mampu berkomunikasi profesional secara fungsional sesuai kebutuhan pekerjaan."
              : "Cenderung bekerja mandiri dan berorientasi tugas; perlu didorong agar lebih komunikatif."
      });
    }

    // Pilar 5: Stabilitas Emosi & Ketahanan Tekanan
    {
      const parts = [];
      const evidence = [];
      if (dScores) {
        const isHighShift = discRec.scoreData.adaptation.level.includes("Tinggi");
        parts.push(isHighShift ? 2.8 : 4.0);
        evidence.push(`DISC Adaptasi: ${discRec.scoreData.adaptation.level}`);
      }
      if (pScores) {
        parts.push((toFiveFromPapi(pScores.E) + toFiveFromPapi(pScores.T) + toFiveFromPapi(pScores.V)) / 3);
        evidence.push(`PAPI Emosi E:${pScores.E}/9, Tempo T:${pScores.T}/9, Energi V:${pScores.V}/9`);
      }
      const avg = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 3;
      competencies.push({
        name: "5. Ketahanan Kerja & Pengendalian Emosi",
        rating: normScore5(avg),
        evidence: evidence.join(" • "),
        note:
          avg >= 4
            ? "Stabil secara emosional, berdaya tahan baik, dan tetap tenang menghadapi tekanan target."
            : avg >= 3
              ? "Mampu mengelola tekanan kerja rutin dengan baik selama ekspektasi peran jelas."
              : "Rentan tertekan bila beban mendadak tinggi atau terdapat ketidaksesuaian peran; perlu check-in berkala."
      });
    }

    // Pilar 6: Motivasi Prestasi & Adaptabilitas Perubahan
    {
      const parts = [];
      const evidence = [];
      if (pScores) {
        parts.push((toFiveFromPapi(pScores.A) + toFiveFromPapi(pScores.Z)) / 2);
        evidence.push(`PAPI Prestasi A:${pScores.A}/9 & Perubahan Z:${pScores.Z}/9`);
      }
      if (cData) {
        parts.push(toFiveFromIq(cData.iq));
        evidence.push(`Daya Adaptasi Kognitif CFIT: ${cData.iq}`);
      }
      if (dScores) {
        parts.push((toFiveFromDisc(dScores.D) + toFiveFromDisc(dScores.I)) / 2);
      }
      const avg = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 3;
      competencies.push({
        name: "6. Dorongan Berprestasi & Adaptabilitas",
        rating: normScore5(avg),
        evidence: evidence.join(" • "),
        note:
          avg >= 4
            ? "Memiliki ambisi pencapaian tinggi dan antusias belajar hal baru maupun perubahan sistem."
            : avg >= 3
              ? "Menunjukkan motivasi kerja stabil dan terbuka pada pembaruan yang tersosialisasi baik."
              : "Lebih nyaman dengan rutinitas mapan dan target bertahap daripada perubahan cepat."
      });
    }

    // 2. Validasi Silang Antar Tes (Cross-Check Konsistensi)
    const crossChecks = [];
    if (dScores && pScores) {
      if (dScores.D >= 2 && pScores.L >= 6) {
        crossChecks.push({
          type: "badge-green",
          label: "Selaras (Leadership)",
          text: `Dominance tinggi di DISC (${dScores.D.toFixed(1)}) terkonfirmasi konsisten oleh skor Peran Kepemimpinan (L:${pScores.L}/9) di PAPI Kostick.`
        });
      } else if (dScores.D >= 2 && pScores.L <= 3) {
        crossChecks.push({
          type: "badge-amber",
          label: "Catatan Konfirmasi",
          text: `DISC menampilkan ketegasan tinggi (D:${dScores.D.toFixed(1)}), namun PAPI menunjukkan preferensi memimpin rendah (L:${pScores.L}/9). Gali apakah kandidat lebih nyaman sebagai spesialis tegas daripada manajer tim.`
        });
      }

      if (dScores.C >= 2 && (pScores.D >= 6 || pScores.C >= 6)) {
        crossChecks.push({
          type: "badge-green",
          label: "Selaras (Ketelitian)",
          text: `Compliance tinggi di DISC (${dScores.C.toFixed(1)}) sejalan dengan ketelitian detail/keteraturan (D:${pScores.D}, C:${pScores.C}) pada PAPI Kostick.`
        });
      } else if (dScores.C >= 2 && pScores.D <= 3 && pScores.C <= 3) {
        crossChecks.push({
          type: "badge-amber",
          label: "Perlu Verifikasi",
          text: `DISC menonjolkan Compliance (C:${dScores.C.toFixed(1)}), tetapi PAPI menunjukkan minat detail/keteraturan rendah (D:${pScores.D}, C:${pScores.C}). Konfirmasikan ketelitian kerja lewat tes teknis/studi kasus.`
        });
      }

      if (dScores.I >= 2 && pScores.S >= 6) {
        crossChecks.push({
          type: "badge-green",
          label: "Selaras (Sosial)",
          text: `Influence tinggi di DISC (${dScores.I.toFixed(1)}) terkonfirmasi oleh Ekstensi Sosial tinggi di PAPI (S:${pScores.S}/9).`
        });
      }
    }

    if (cData && pScores) {
      if (cData.iq >= 115 && pScores.W >= 7 && pScores.Z <= 3) {
        crossChecks.push({
          type: "badge-blue",
          label: "Dinamika Kognitif-Peran",
          text: `Kapasitas intelektual tinggi (IQ ${cData.iq}) disertai kebutuhan SOP/aturan tinggi (W:${pScores.W}/9). Kandidat sangat potensial namun membutuhkan kejelasan ekspektasi dan struktur kerja di awal.`
        });
      } else if (cData.iq >= 115 && pScores.A >= 7 && pScores.Z >= 6) {
        crossChecks.push({
          type: "badge-green",
          label: "High-Potential Talent",
          text: `Kombinasi IQ ${cData.iq} dengan dorongan prestasi (A:${pScores.A}/9) dan keterbukaan inovasi (Z:${pScores.Z}/9) menunjukkan potensi akselerasi karier yang kuat.`
        });
      }
    }

    if (!crossChecks.length) {
      crossChecks.push({
        type: "badge-blue",
        label: "Profil Komplementer",
        text: "Hasil dari instrumen yang tersedia saling melengkapi tanpa kontradiksi ekstrem. Lanjutkan dengan wawancara berbasis perilaku (BEI) sesuai posisi."
      });
    }

    // 3. Rekomendasi Keseluruhan & Panduan Onboarding 90 Hari Pertama
    const overallAvg = competencies.reduce((s, c) => s + c.rating.level, 0) / competencies.length;
    let overallVerdict = { label: "Direkomendasikan", badge: "badge-blue" };
    if (overallAvg >= 4.0) overallVerdict = { label: "Sangat Direkomendasikan", badge: "badge-green" };
    else if (overallAvg < 2.8) overallVerdict = { label: "Dipertimbangkan dengan Catatan", badge: "badge-amber" };

    const onboardingTips = [];
    if (pScores && pScores.W >= 6) {
      onboardingTips.push("Sediakan SOP tertulis, KPI mingguan yang terukur, dan checklist onboarding yang jelas di 30 hari pertama.");
    } else if (dScores && dScores.D >= 2.5) {
      onboardingTips.push("Berikan target kinerja yang menantang serta ruang otonomi pengambilan keputusan agar tidak cepat merasa dikekang.");
    } else {
      onboardingTips.push("Tetapkan target bertahap 30-60-90 hari dengan sesi evaluasi dua mingguan bersama atasan langsung.");
    }

    if (dScores && dScores.S >= 2) {
      onboardingTips.push("Kenalkan secara hangat dengan anggota tim inti dan sediakan buddy/mentor selama masa adaptasi.");
    }
    if (cData && cData.iq < 95) {
      onboardingTips.push("Gunakan instruksi praktis berbasis praktik langsung (hands-on training) untuk sistem atau alur kerja baru.");
    } else if (cData && cData.iq >= 120) {
      onboardingTips.push("Libatkan dalam proyek pemecahan masalah atau perbaikan proses agar potensi analitisnya tersalurkan.");
    }

    const combinedRoles = new Set();
    if (discRec) discRec.scoreData.profile.recommendedRoles.forEach((r) => combinedRoles.add(r));
    if (papiRec) papiRec.scoreData.synthesis.recommendedRoles.forEach((r) => combinedRoles.add(r));
    if (cData) cData.cognitive.recommendedRoles.forEach((r) => combinedRoles.add(r));

    return {
      overallVerdict,
      overallAvg: Number(overallAvg.toFixed(1)),
      competencies,
      crossChecks,
      onboardingTips,
      recommendedRoles: Array.from(combinedRoles).slice(0, 6)
    };
  }

  function renderIntegratedReportHtml(discRec, papiRec, cfitRec, meta = {}) {
    const primaryRec = discRec || papiRec || cfitRec;
    if (!primaryRec) {
      return '<div class="alert alert-warn">Pilih minimal satu hasil tes untuk menyusun laporan terpadu.</div>';
    }

    const syn = buildIntegratedAssessment(discRec, papiRec, cfitRec);
    const companyName = meta.companyName || primaryRec.companyName || "Perusahaan";
    const candName = meta.candidateName || primaryRec.candidateName;
    const candPos = meta.position || primaryRec.position;

    const testCount = [discRec, papiRec, cfitRec].filter(Boolean).length;

    const discCard = discRec
      ? `
        <div class="stat-card">
          <div class="stat-label">1. Perilaku Kerja (DISC)</div>
          <div style="font-size:1.3rem; font-weight:800; margin:0.25rem 0;">${escapeHtml(discRec.scoreData.patterns.change.displayCode)}</div>
          <div style="font-size:0.82rem; font-weight:600; color:var(--primary);">${escapeHtml(discRec.scoreData.profile.title)}</div>
          <div style="font-size:0.76rem; color:var(--text-light); margin-top:0.25rem;">
            Publik: ${escapeHtml(discRec.scoreData.patterns.public.displayCode)} &bull; Alami: ${escapeHtml(discRec.scoreData.patterns.core.displayCode)}
          </div>
        </div>
      `
      : `<div class="stat-card" style="opacity:0.65;"><div class="stat-label">1. Perilaku Kerja (DISC)</div><div style="margin-top:0.5rem; font-size:0.85rem; color:var(--text-light);">Belum ada data DISC</div></div>`;

    const papiCard = papiRec
      ? `
        <div class="stat-card">
          <div class="stat-label">2. Peran &amp; Kebutuhan (PAPI Kostick)</div>
          <div style="font-size:1.05rem; font-weight:800; margin:0.3rem 0;">${escapeHtml(papiRec.scoreData.synthesis.summaryBadge)}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(papiRec.scoreData.synthesis.headline)}</div>
        </div>
      `
      : `<div class="stat-card" style="opacity:0.65;"><div class="stat-label">2. Peran &amp; Kebutuhan (PAPI)</div><div style="margin-top:0.5rem; font-size:0.85rem; color:var(--text-light);">Belum ada data PAPI Kostick</div></div>`;

    const cfitCard = cfitRec
      ? `
        <div class="stat-card">
          <div class="stat-label">3. Kapasitas Kognitif (CFIT)</div>
          <div style="display:flex; align-items:baseline; gap:0.5rem; margin:0.2rem 0;">
            <span style="font-size:1.5rem; font-weight:800; color:var(--primary);">IQ ${cfitRec.scoreData.iq}</span>
            <span style="font-size:0.82rem; color:var(--text-light);">${cfitRec.scoreData.rawTotal}/50 (P${cfitRec.scoreData.percentile})</span>
          </div>
          <span class="badge ${cfitRec.scoreData.classification.badge}">${escapeHtml(cfitRec.scoreData.classification.label)}</span>
        </div>
      `
      : `<div class="stat-card" style="opacity:0.65;"><div class="stat-label">3. Kapasitas Kognitif (CFIT)</div><div style="margin-top:0.5rem; font-size:0.85rem; color:var(--text-light);">Belum ada data CFIT</div></div>`;

    const compRows = syn.competencies
      .map(
        (c) => `
      <tr>
        <td>
          <div style="font-weight:700;">${escapeHtml(c.name)}</div>
          <div style="font-size:0.75rem; color:var(--text-light);">${escapeHtml(c.evidence)}</div>
        </td>
        <td style="text-align:center; white-space:nowrap;">
          <span class="badge ${c.rating.badge}">${escapeHtml(c.rating.text)}</span>
        </td>
        <td style="font-size:0.84rem; color:var(--text-muted);">${escapeHtml(c.note)}</td>
      </tr>
    `
      )
      .join("");

    const visualPanels = [];
    if (discRec) {
      visualPanels.push(
        window.DISCEngine.renderDiscGraphSvg(discRec.scoreData.graphs.change, {
          title: "DISC — Graph 3 (Change / Profil Utama)",
          subtitle: `Pola ${discRec.scoreData.patterns.change.displayCode}`,
          lineColor: "#0f172a"
        })
      );
    }
    if (papiRec) {
      visualPanels.push(window.PAPIEngine.renderPapiWheelSvg(papiRec.scoreData.scores));
    }
    if (cfitRec) {
      visualPanels.push(window.CFITEngine.renderCfitChartSvg(cfitRec.scoreData.subResults));
    }

    return `
      <div class="report-document">
        <div class="card-header" style="border-bottom: 2px solid var(--border); padding-bottom: 1rem;">
          <div>
            <div style="font-size: 0.78rem; font-weight: 800; text-transform: uppercase; color: var(--primary); letter-spacing: 0.06em;">
              Laporan Interpretasi Karyawan Awal (Psikogram Terpadu ${testCount}/3 Tes) &bull; ${escapeHtml(companyName)}
            </div>
            <h2 style="margin: 0.25rem 0; font-size: 1.5rem;">${escapeHtml(candName)}</h2>
            <div style="font-size: 0.88rem; color: var(--text-muted);">
              Posisi Target: <strong>${escapeHtml(candPos)}</strong>
              ${primaryRec.education ? ` &bull; Pendidikan: ${escapeHtml(primaryRec.education)}` : ""}
              ${primaryRec.candidateEmail ? ` &bull; ${escapeHtml(primaryRec.candidateEmail)}` : ""}
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:0.76rem; color:var(--text-light); margin-bottom:0.25rem;">Rekomendasi Keseluruhan</div>
            <span class="badge ${syn.overallVerdict.badge}" style="font-size:0.88rem; padding:0.35rem 0.85rem;">${escapeHtml(syn.overallVerdict.label)} (${syn.overallAvg}/5)</span>
            <div style="font-size:0.76rem; color:var(--text-light); margin-top:0.35rem;">Tanggal Laporan: ${new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })}</div>
          </div>
        </div>

        <div class="stats-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 1rem;">
          ${discCard}
          ${papiCard}
          ${cfitCard}
        </div>

        <h3 style="margin: 1.15rem 0 0.6rem; font-size:1.05rem;">Matriks Kesesuaian Kompetensi Karyawan Awal</h3>
        <div class="data-table-wrap" style="margin-bottom: 1.25rem;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Aspek Kompetensi</th>
                <th style="text-align:center;">Penilaian</th>
                <th>Interpretasi Gabungan</th>
              </tr>
            </thead>
            <tbody>${compRows}</tbody>
          </table>
        </div>

        <div class="report-sections" style="margin-bottom: 1.25rem;">
          <div class="report-box">
            <h4>Validasi Silang Antar Instrumen (DISC &bull; PAPI &bull; CFIT)</h4>
            <div style="display:flex; flex-direction:column; gap:0.55rem;">
              ${syn.crossChecks
                .map(
                  (cc) => `
                <div style="font-size:0.84rem; color:var(--text-muted);">
                  <span class="badge ${cc.type}" style="margin-right:0.35rem;">${escapeHtml(cc.label)}</span>
                  ${escapeHtml(cc.text)}
                </div>
              `
                )
                .join("")}
            </div>
          </div>
          <div class="report-box">
            <h4>Panduan Onboarding 90 Hari Pertama &amp; Penempatan</h4>
            <ul>${syn.onboardingTips.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
            <hr style="border:none; border-top:1px solid var(--border); margin:0.65rem 0;" />
            <div style="font-size:0.83rem;"><strong>Rekomendasi Peran / Jabatan:</strong> ${syn.recommendedRoles.map((r) => escapeHtml(r)).join(" &bull; ")}</div>
          </div>
        </div>

        <h3 style="margin: 1.15rem 0 0.6rem; font-size:1.05rem;">Visualisasi Grafik Pendukung</h3>
        <div class="charts-grid" style="grid-template-columns: repeat(${Math.max(1, Math.min(2, visualPanels.length))}, minmax(0, 1fr));">
          ${visualPanels.join("")}
        </div>
      </div>
    `;
  }

  window.IntegratedReportEngine = {
    buildIntegratedAssessment,
    renderIntegratedReportHtml
  };
})();
