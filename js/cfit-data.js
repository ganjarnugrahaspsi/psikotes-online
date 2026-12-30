/**
 * Bank Soal & Perender Figural SVG CFIT (Culture Fair Intelligence Test — Skala 3 Adaptasi)
 * 4 Subtes (Total 50 Soal, Standar Waktu 12.5 Menit):
 * - Subtes 1: Series (13 soal, 3 menit, pilih 1 dari A-F)
 * - Subtes 2: Classification (14 soal, 4 menit, pilih 2 dari A-E)
 * - Subtes 3: Matrices (13 soal, 3 menit, pilih 1 dari A-F)
 * - Subtes 4: Conditions / Topology (10 soal, 2.5 menit, pilih 1 dari A-E)
 */
(function () {
  let patCounter = 0;

  function polyPoints(cx, cy, r, sides, rotDeg = 0) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = ((rotDeg - 90 + (360 / sides) * i) * Math.PI) / 180;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(" ");
  }

  function resolveFill(fill, hatchId) {
    if (fill === "solid") return "#0f172a";
    if (fill === "gray") return "#94a3b8";
    if (fill === "hatch") return `url(#${hatchId})`;
    return "none";
  }

  function renderLayer(l, hatchId) {
    const stroke = l.stroke || "#0f172a";
    const sw = l.sw || 2.4;
    const fill = resolveFill(l.fill, hatchId);
    const rot = l.rot ? ` transform="rotate(${l.rot} ${l.cx ?? 50} ${l.cy ?? 50})"` : "";

    switch (l.type) {
      case "circle":
        return `<circle cx="${l.cx ?? 50}" cy="${l.cy ?? 50}" r="${l.r ?? 24}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
      case "rect": {
        const w = l.w ?? 40;
        const h = l.h ?? w;
        const x = (l.cx ?? 50) - w / 2;
        const y = (l.cy ?? 50) - h / 2;
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${rot} />`;
      }
      case "poly":
        return `<polygon points="${polyPoints(l.cx ?? 50, l.cy ?? 50, l.r ?? 26, l.sides ?? 3, l.rot ?? 0)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
      case "line":
        return `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"${rot} />`;
      case "dot":
        return `<circle cx="${l.cx ?? 50}" cy="${l.cy ?? 50}" r="${l.r ?? 4.5}" fill="${l.fill === "white" ? "#ffffff" : stroke}" stroke="${stroke}" stroke-width="${l.fill === "white" ? 2 : 0}" />`;
      case "arrow": {
        const len = l.len ?? 26;
        const cx = l.cx ?? 50;
        const cy = l.cy ?? 50;
        return `
          <g transform="rotate(${l.rot ?? 0} ${cx} ${cy})">
            <line x1="${cx}" y1="${cy + len * 0.55}" x2="${cx}" y2="${cy - len * 0.55}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />
            <polyline points="${cx - 7},${cy - len * 0.25} ${cx},${cy - len * 0.58} ${cx + 7},${cy - len * 0.25}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />
          </g>
        `;
      }
      case "cross": {
        const r = l.r ?? 18;
        const cx = l.cx ?? 50;
        const cy = l.cy ?? 50;
        return `
          <g transform="rotate(${l.rot ?? 0} ${cx} ${cy})">
            <line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />
            <line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />
          </g>
        `;
      }
      case "lshape": {
        const cx = l.cx ?? 50;
        const cy = l.cy ?? 50;
        const s = l.s ?? 20;
        const flip = l.flip ? ` scale(-1, 1) translate(${-2 * cx}, 0)` : "";
        return `
          <g transform="rotate(${l.rot ?? 0} ${cx} ${cy})${flip}">
            <polyline points="${cx - s * 0.6},${cy - s * 0.7} ${cx - s * 0.6},${cy + s * 0.7} ${cx + s * 0.7},${cy + s * 0.7}" fill="none" stroke="${stroke}" stroke-width="${sw + 0.8}" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="${cx + s * 0.7}" cy="${cy + s * 0.7}" r="3.5" fill="${stroke}" />
          </g>
        `;
      }
      case "flag": {
        const cx = l.cx ?? 50;
        const cy = l.cy ?? 50;
        const flip = l.flip ? -1 : 1;
        return `
          <g transform="rotate(${l.rot ?? 0} ${cx} ${cy})">
            <line x1="${cx}" y1="${cy + 22}" x2="${cx}" y2="${cy - 22}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />
            <polygon points="${cx},${cy - 22} ${cx + 18 * flip},${cy - 14} ${cx},${cy - 6}" fill="${fill === "none" ? stroke : fill}" stroke="${stroke}" stroke-width="1.8" />
          </g>
        `;
      }
      case "arc": {
        const cx = l.cx ?? 50;
        const cy = l.cy ?? 50;
        const r = l.r ?? 24;
        return `
          <g transform="rotate(${l.rot ?? 0} ${cx} ${cy})">
            <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${stroke}" stroke-width="${sw + 0.5}" stroke-linecap="round" />
          </g>
        `;
      }
      default:
        return "";
    }
  }

  function renderCfitFigureSvg(layers, size = 84) {
    const hatchId = `cfitHatch_${++patCounter}`;
    const body = (layers || []).map((l) => renderLayer(l, hatchId)).join("");
    return `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}" style="display:block; background:#ffffff; border:1.5px solid #cbd5e1; border-radius:8px;">
        <defs>
          <pattern id="${hatchId}" width="7" height="7" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="7" stroke="#0f172a" stroke-width="2.2" />
          </pattern>
        </defs>
        ${body}
      </svg>
    `;
  }

  // Helper pembangun bentuk ringkas
  const cornerCoords = [
    [26, 26],
    [74, 26],
    [74, 74],
    [26, 74]
  ];
  const gridCoords = [
    [25, 25], [50, 25], [75, 25],
    [25, 50], [50, 50], [75, 50],
    [25, 75], [50, 75], [75, 75]
  ];

  function dotsInRow(count, fill = "solid", y = 50, r = 6) {
    const out = [];
    const startX = 50 - ((count - 1) * 16) / 2;
    for (let i = 0; i < count; i++) {
      out.push({ type: "dot", cx: startX + i * 16, cy: y, r, fill });
    }
    return out;
  }

  function concentricCircles(count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push({ type: "circle", r: 10 + i * 9 });
    }
    return out;
  }

  function parallelLines(count, rot = 0) {
    const out = [];
    const startY = 50 - ((count - 1) * 12) / 2;
    for (let i = 0; i < count; i++) {
      out.push({ type: "line", x1: 24, y1: startY + i * 12, x2: 76, y2: startY + i * 12, rot });
    }
    return out;
  }

  function starSpokes(count, startDeg = 0) {
    const out = [{ type: "dot", r: 4.5 }];
    for (let i = 0; i < count; i++) {
      const a = ((startDeg - 90 + i * (360 / count)) * Math.PI) / 180;
      out.push({
        type: "line",
        x1: 50,
        y1: 50,
        x2: Number((50 + 28 * Math.cos(a)).toFixed(1)),
        y2: Number((50 + 28 * Math.sin(a)).toFixed(1))
      });
    }
    return out;
  }

  // =========================================================================
  // SUBTES 1: SERIES (13 Soal, 3 Menit = 180 dtk, Pilih 1 A..F)
  // =========================================================================
  const SUBTEST_1_ITEMS = [
    {
      id: "S1-1",
      rule: "Panah berputar 45° searah jarum jam setiap langkah (0° → 45° → 90° → 135°).",
      seq: [
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 0 }],
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 45 }],
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 90 }]
      ],
      options: [
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 180 }],
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 135 }],
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 225 }],
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 45 }],
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 315 }],
        [{ type: "circle", r: 34 }, { type: "arrow", rot: 270 }]
      ],
      answer: "B"
    },
    {
      id: "S1-2",
      rule: "Jumlah titik bertambah 1 tiap langkah (1 → 2 → 3 → 4).",
      seq: [
        dotsInRow(1),
        dotsInRow(2),
        dotsInRow(3)
      ],
      options: [
        dotsInRow(2),
        dotsInRow(5),
        dotsInRow(4),
        dotsInRow(4, "white"),
        dotsInRow(3, "white"),
        [{ type: "rect", w: 46 }]
      ],
      answer: "C"
    },
    {
      id: "S1-3",
      rule: "Titik berpindah mengelilingi 4 sudut persegi searah jarum jam.",
      seq: [
        [{ type: "rect", w: 58 }, { type: "dot", cx: cornerCoords[0][0], cy: cornerCoords[0][1], r: 6 }],
        [{ type: "rect", w: 58 }, { type: "dot", cx: cornerCoords[1][0], cy: cornerCoords[1][1], r: 6 }],
        [{ type: "rect", w: 58 }, { type: "dot", cx: cornerCoords[2][0], cy: cornerCoords[2][1], r: 6 }]
      ],
      options: [
        [{ type: "rect", w: 58 }, { type: "dot", cx: cornerCoords[0][0], cy: cornerCoords[0][1], r: 6 }],
        [{ type: "rect", w: 58 }, { type: "dot", cx: 50, cy: 50, r: 6 }],
        [{ type: "rect", w: 58 }, { type: "dot", cx: cornerCoords[1][0], cy: cornerCoords[1][1], r: 6 }],
        [{ type: "rect", w: 58 }, { type: "dot", cx: cornerCoords[3][0], cy: cornerCoords[3][1], r: 6 }],
        [{ type: "circle", r: 29 }, { type: "dot", cx: cornerCoords[3][0], cy: cornerCoords[3][1], r: 6 }],
        [{ type: "rect", w: 58 }, { type: "dot", cx: cornerCoords[2][0], cy: cornerCoords[2][1], r: 6 }]
      ],
      answer: "D"
    },
    {
      id: "S1-4",
      rule: "Jumlah sisi poligon bertambah 1 tiap langkah (3 → 4 → 5 → 6 sisi).",
      seq: [
        [{ type: "poly", sides: 3, r: 28 }],
        [{ type: "poly", sides: 4, r: 28, rot: 45 }],
        [{ type: "poly", sides: 5, r: 28 }]
      ],
      options: [
        [{ type: "poly", sides: 6, r: 28 }],
        [{ type: "poly", sides: 4, r: 28 }],
        [{ type: "circle", r: 28 }],
        [{ type: "poly", sides: 3, r: 28, rot: 180 }],
        [{ type: "poly", sides: 5, r: 28, fill: "solid" }],
        [{ type: "poly", sides: 8, r: 28 }]
      ],
      answer: "A"
    },
    {
      id: "S1-5",
      rule: "Jumlah garis sejajar berkurang 1 tiap langkah (5 → 4 → 3 → 2).",
      seq: [
        parallelLines(5),
        parallelLines(4),
        parallelLines(3)
      ],
      options: [
        parallelLines(1),
        parallelLines(4),
        parallelLines(2, 90),
        parallelLines(2),
        parallelLines(3, 45),
        parallelLines(5)
      ],
      answer: "D"
    },
    {
      id: "S1-6",
      rule: "Lingkaran konsentris bertambah 1 cincin setiap langkah (1 → 2 → 3 → 4).",
      seq: [
        concentricCircles(1),
        concentricCircles(2),
        concentricCircles(3)
      ],
      options: [
        concentricCircles(2),
        concentricCircles(3),
        [{ type: "rect", w: 60 }, ...concentricCircles(2)],
        concentricCircles(5),
        concentricCircles(4),
        [{ type: "circle", r: 36, fill: "hatch" }]
      ],
      answer: "E"
    },
    {
      id: "S1-7",
      rule: "Bentuk sama (segitiga) berputar +90° searah jarum jam dan isi bergantian kosong-hitam.",
      seq: [
        [{ type: "poly", sides: 3, r: 26, rot: 0, fill: "none" }],
        [{ type: "poly", sides: 3, r: 26, rot: 90, fill: "solid" }],
        [{ type: "poly", sides: 3, r: 26, rot: 180, fill: "none" }]
      ],
      options: [
        [{ type: "poly", sides: 3, r: 26, rot: 270, fill: "none" }],
        [{ type: "poly", sides: 3, r: 26, rot: 90, fill: "none" }],
        [{ type: "poly", sides: 3, r: 26, rot: 270, fill: "solid" }],
        [{ type: "poly", sides: 3, r: 26, rot: 0, fill: "solid" }],
        [{ type: "poly", sides: 3, r: 26, rot: 180, fill: "solid" }],
        [{ type: "poly", sides: 4, r: 26, rot: 45, fill: "solid" }]
      ],
      answer: "C"
    },
    {
      id: "S1-8",
      rule: "Bendera berputar 90° berlawanan arah jarum jam tiap langkah.",
      seq: [
        [{ type: "flag", rot: 0 }],
        [{ type: "flag", rot: 270 }],
        [{ type: "flag", rot: 180 }]
      ],
      options: [
        [{ type: "flag", rot: 0 }],
        [{ type: "flag", rot: 90 }],
        [{ type: "flag", rot: 90, flip: true }],
        [{ type: "flag", rot: 180, flip: true }],
        [{ type: "flag", rot: 45 }],
        [{ type: "flag", rot: 270 }]
      ],
      answer: "B"
    },
    {
      id: "S1-9",
      rule: "Titik bergerak menyusuri diagonal dari kiri-atas ke tengah lalu kanan-bawah; langkah ke-4 kembali ke tengah dengan lingkaran luar.",
      seq: [
        [{ type: "dot", cx: gridCoords[0][0], cy: gridCoords[0][1], r: 6 }, { type: "circle", cx: 50, cy: 50, r: 14 }],
        [{ type: "dot", cx: gridCoords[4][0], cy: gridCoords[4][1], r: 6 }, { type: "circle", cx: 50, cy: 50, r: 22 }],
        [{ type: "dot", cx: gridCoords[8][0], cy: gridCoords[8][1], r: 6 }, { type: "circle", cx: 50, cy: 50, r: 30 }]
      ],
      options: [
        [{ type: "dot", cx: gridCoords[2][0], cy: gridCoords[2][1], r: 6 }, { type: "circle", cx: 50, cy: 50, r: 38 }],
        [{ type: "dot", cx: gridCoords[4][0], cy: gridCoords[4][1], r: 6 }, { type: "circle", cx: 50, cy: 50, r: 38 }],
        [{ type: "dot", cx: gridCoords[8][0], cy: gridCoords[8][1], r: 6 }, { type: "circle", cx: 50, cy: 50, r: 22 }],
        [{ type: "dot", cx: gridCoords[6][0], cy: gridCoords[6][1], r: 6 }, { type: "circle", cx: 50, cy: 50, r: 30 }],
        [{ type: "dot", cx: gridCoords[4][0], cy: gridCoords[4][1], r: 6 }, { type: "rect", w: 72 }],
        [{ type: "dot", cx: gridCoords[0][0], cy: gridCoords[0][1], r: 6 }, { type: "circle", cx: 50, cy: 50, r: 38 }]
      ],
      answer: "B"
    },
    {
      id: "S1-10",
      rule: "Jumlah jari-jari bintang bertambah 1 tiap langkah (2 → 3 → 4 → 5).",
      seq: [
        starSpokes(2),
        starSpokes(3),
        starSpokes(4)
      ],
      options: [
        starSpokes(3),
        starSpokes(6),
        starSpokes(4, 45),
        starSpokes(5),
        starSpokes(2, 90),
        [{ type: "cross", r: 28 }]
      ],
      answer: "D"
    },
    {
      id: "S1-11",
      rule: "Persegi mengecil bertahap sekaligus berubah pola isi: penuh → bergaris → abu-abu → kosong.",
      seq: [
        [{ type: "rect", w: 68, fill: "solid" }],
        [{ type: "rect", w: 54, fill: "hatch" }],
        [{ type: "rect", w: 40, fill: "gray" }]
      ],
      options: [
        [{ type: "rect", w: 26, fill: "solid" }],
        [{ type: "rect", w: 54, fill: "none" }],
        [{ type: "circle", r: 14, fill: "none" }],
        [{ type: "rect", w: 26, fill: "hatch" }],
        [{ type: "rect", w: 26, fill: "none" }],
        [{ type: "rect", w: 14, fill: "gray" }]
      ],
      answer: "E"
    },
    {
      id: "S1-12",
      rule: "Busur berputar +90° searah jarum jam dan titik tengah membesar bergantian kecil-besar.",
      seq: [
        [{ type: "arc", rot: 0 }, { type: "dot", r: 4 }],
        [{ type: "arc", rot: 90 }, { type: "dot", r: 9 }],
        [{ type: "arc", rot: 180 }, { type: "dot", r: 4 }]
      ],
      options: [
        [{ type: "arc", rot: 270 }, { type: "dot", r: 4 }],
        [{ type: "arc", rot: 270 }, { type: "dot", r: 9 }],
        [{ type: "arc", rot: 90 }, { type: "dot", r: 9 }],
        [{ type: "arc", rot: 0 }, { type: "dot", r: 9 }],
        [{ type: "circle", r: 24 }, { type: "dot", r: 9 }],
        [{ type: "arc", rot: 180 }, { type: "dot", r: 9 }]
      ],
      answer: "B"
    },
    {
      id: "S1-13",
      rule: "Tanda silang (+) berputar 45°, dan titik luar berpindah ke kuadran berlawanan searah jarum jam (atas → kanan → bawah → kiri).",
      seq: [
        [{ type: "cross", r: 22, rot: 0 }, { type: "dot", cx: 50, cy: 18, r: 5 }],
        [{ type: "cross", r: 22, rot: 45 }, { type: "dot", cx: 82, cy: 50, r: 5 }],
        [{ type: "cross", r: 22, rot: 0 }, { type: "dot", cx: 50, cy: 82, r: 5 }]
      ],
      options: [
        [{ type: "cross", r: 22, rot: 0 }, { type: "dot", cx: 18, cy: 50, r: 5 }],
        [{ type: "cross", r: 22, rot: 45 }, { type: "dot", cx: 50, cy: 18, r: 5 }],
        [{ type: "cross", r: 22, rot: 45 }, { type: "dot", cx: 82, cy: 50, r: 5 }],
        [{ type: "cross", r: 22, rot: 45 }, { type: "dot", cx: 18, cy: 50, r: 5 }],
        [{ type: "cross", r: 22, rot: 0 }, { type: "dot", cx: 82, cy: 50, r: 5 }],
        [{ type: "cross", r: 22, rot: 45 }, { type: "dot", cx: 50, cy: 82, r: 5 }]
      ],
      answer: "D"
    }
  ];

  // =========================================================================
  // SUBTES 2: CLASSIFICATION (14 Soal, 4 Menit = 240 dtk, Pilih 2 dari A..E)
  // =========================================================================
  const SUBTEST_2_ITEMS = [
    {
      id: "S2-1",
      rule: "3 gambar berbentuk lingkaran; 2 gambar lainnya berbentuk persegi.",
      options: [
        [{ type: "circle", r: 28 }],
        [{ type: "rect", w: 50 }],
        [{ type: "circle", r: 20 }],
        [{ type: "rect", w: 36, rot: 45 }],
        [{ type: "circle", r: 34 }]
      ],
      answers: ["B", "D"]
    },
    {
      id: "S2-2",
      rule: "3 gambar memiliki isi hitam penuh (solid); 2 gambar lainnya kosong (outline).",
      options: [
        [{ type: "poly", sides: 3, r: 26, fill: "solid" }],
        [{ type: "rect", w: 46, fill: "solid" }],
        [{ type: "circle", r: 24, fill: "none" }],
        [{ type: "poly", sides: 5, r: 26, fill: "solid" }],
        [{ type: "poly", sides: 4, r: 26, fill: "none" }]
      ],
      answers: ["C", "E"]
    },
    {
      id: "S2-3",
      rule: "3 gambar memiliki tepat 3 titik; 2 gambar lainnya memiliki jumlah titik berbeda (2 dan 4).",
      options: [
        dotsInRow(3),
        dotsInRow(2),
        [{ type: "dot", cx: 50, cy: 26, r: 5.5 }, { type: "dot", cx: 30, cy: 66, r: 5.5 }, { type: "dot", cx: 70, cy: 66, r: 5.5 }],
        [{ type: "dot", cx: 28, cy: 28, r: 5.5 }, { type: "dot", cx: 50, cy: 50, r: 5.5 }, { type: "dot", cx: 72, cy: 72, r: 5.5 }],
        dotsInRow(4)
      ],
      answers: ["B", "E"]
    },
    {
      id: "S2-4",
      rule: "3 gambar adalah rotasi bentuk L yang identik; 2 gambar lainnya adalah hasil pencerminan (flip).",
      options: [
        [{ type: "lshape", rot: 0 }],
        [{ type: "lshape", rot: 90 }],
        [{ type: "lshape", rot: 0, flip: true }],
        [{ type: "lshape", rot: 180 }],
        [{ type: "lshape", rot: 180, flip: true }]
      ],
      answers: ["C", "E"]
    },
    {
      id: "S2-5",
      rule: "3 gambar memiliki titik berada DI DALAM bangun; 2 gambar lainnya memiliki titik DI LUAR bangun.",
      options: [
        [{ type: "circle", r: 22 }, { type: "dot", cx: 50, cy: 50, r: 5 }],
        [{ type: "rect", w: 38 }, { type: "dot", cx: 82, cy: 22, r: 5 }],
        [{ type: "poly", sides: 3, r: 26 }, { type: "dot", cx: 50, cy: 55, r: 5 }],
        [{ type: "rect", w: 46 }, { type: "dot", cx: 44, cy: 48, r: 5 }],
        [{ type: "circle", r: 20 }, { type: "dot", cx: 18, cy: 80, r: 5 }]
      ],
      answers: ["B", "E"]
    },
    {
      id: "S2-6",
      rule: "3 gambar berpola garis paralel horizontal/vertikal berjumlah 3; 2 gambar lainnya berjumlah 2 dan 4.",
      options: [
        parallelLines(3, 0),
        parallelLines(3, 90),
        parallelLines(2, 0),
        parallelLines(3, 45),
        parallelLines(4, 90)
      ],
      answers: ["C", "E"]
    },
    {
      id: "S2-7",
      rule: "3 gambar berisi bangun bersisi lurus beraturan dengan arsiran bergaris; 2 lainnya tidak berarsir.",
      options: [
        [{ type: "poly", sides: 4, r: 26, fill: "hatch" }],
        [{ type: "poly", sides: 3, r: 26, fill: "none" }],
        [{ type: "poly", sides: 5, r: 26, fill: "hatch" }],
        [{ type: "poly", sides: 6, r: 26, fill: "none" }],
        [{ type: "circle", r: 26, fill: "hatch" }]
      ],
      answers: ["B", "D"]
    },
    {
      id: "S2-8",
      rule: "3 gambar memiliki panah mengarah ke garis tepi yang sama (rotasi 0°, 90°, 180° dari panah + titik di pangkal); 2 gambar memiliki titik di ujung panah.",
      options: [
        [{ type: "arrow", rot: 0 }, { type: "dot", cx: 50, cy: 74, r: 5 }],
        [{ type: "arrow", rot: 90 }, { type: "dot", cx: 26, cy: 50, r: 5 }],
        [{ type: "arrow", rot: 0 }, { type: "dot", cx: 50, cy: 22, r: 5 }],
        [{ type: "arrow", rot: 180 }, { type: "dot", cx: 50, cy: 26, r: 5 }],
        [{ type: "arrow", rot: 270 }, { type: "dot", cx: 22, cy: 50, r: 5 }]
      ],
      answers: ["C", "E"]
    },
    {
      id: "S2-9",
      rule: "3 gambar memiliki 2 bangun yang identik ukuran & jenisnya berjajar; 2 gambar memiliki 2 bangun berbeda.",
      options: [
        [{ type: "circle", cx: 33, cy: 50, r: 14 }, { type: "circle", cx: 67, cy: 50, r: 14 }],
        [{ type: "rect", cx: 33, cy: 50, w: 24 }, { type: "circle", cx: 67, cy: 50, r: 13 }],
        [{ type: "rect", cx: 33, cy: 50, w: 24 }, { type: "rect", cx: 67, cy: 50, w: 24 }],
        [{ type: "poly", cx: 33, cy: 50, sides: 3, r: 16 }, { type: "poly", cx: 67, cy: 50, sides: 3, r: 16 }],
        [{ type: "poly", cx: 33, cy: 50, sides: 3, r: 16 }, { type: "rect", cx: 67, cy: 50, w: 22 }]
      ],
      answers: ["B", "E"]
    },
    {
      id: "S2-10",
      rule: "3 gambar merupakan variasi bendera rotasi normal; 2 gambar merupakan pencerminan bendera.",
      options: [
        [{ type: "flag", rot: 0, flip: true }],
        [{ type: "flag", rot: 0, flip: false }],
        [{ type: "flag", rot: 90, flip: false }],
        [{ type: "flag", rot: 180, flip: true }],
        [{ type: "flag", rot: 270, flip: false }]
      ],
      answers: ["A", "D"]
    },
    {
      id: "S2-11",
      rule: "3 gambar memiliki bangun luar dan bangun dalam yang SAMA jenisnya; 2 gambar berbeda jenis.",
      options: [
        [{ type: "circle", r: 34 }, { type: "circle", r: 16 }],
        [{ type: "rect", w: 62 }, { type: "rect", w: 30 }],
        [{ type: "rect", w: 62 }, { type: "circle", r: 16 }],
        [{ type: "poly", sides: 3, r: 34 }, { type: "poly", sides: 3, r: 16 }],
        [{ type: "circle", r: 34 }, { type: "poly", sides: 3, r: 16 }]
      ],
      answers: ["C", "E"]
    },
    {
      id: "S2-12",
      rule: "3 gambar menunjukkan garis melintang miring (diagonal); 2 gambar menunjukkan garis tegak lurus (horizontal/vertikal).",
      options: [
        [{ type: "line", x1: 22, y1: 22, x2: 78, y2: 78 }],
        [{ type: "line", x1: 22, y1: 50, x2: 78, y2: 50 }],
        [{ type: "line", x1: 22, y1: 78, x2: 78, y2: 22 }],
        [{ type: "line", x1: 50, y1: 18, x2: 50, y2: 82 }],
        [{ type: "line", x1: 20, y1: 35, x2: 80, y2: 65 }]
      ],
      answers: ["B", "D"]
    },
    {
      id: "S2-13",
      rule: "3 gambar memiliki tepat 4 jari-jari bintang; 2 gambar memiliki 3 dan 5 jari-jari.",
      options: [
        starSpokes(4, 0),
        starSpokes(4, 45),
        starSpokes(3, 0),
        starSpokes(4, 22),
        starSpokes(5, 0)
      ],
      answers: ["C", "E"]
    },
    {
      id: "S2-14",
      rule: "3 gambar memiliki tepat 2 lingkaran konsentris; 2 gambar memiliki 1 dan 3 lingkaran konsentris.",
      options: [
        concentricCircles(1),
        [{ type: "circle", r: 24 }, { type: "circle", r: 10 }],
        [{ type: "circle", r: 32 }, { type: "circle", r: 18 }],
        concentricCircles(3),
        [{ type: "circle", r: 35 }, { type: "circle", r: 13 }]
      ],
      answers: ["A", "D"]
    }
  ];

  // =========================================================================
  // SUBTES 3: MATRICES (13 Soal, 3 Menit = 180 dtk, Matriks 2x2 atau 3x3)
  // =========================================================================
  const SUBTEST_3_ITEMS = [
    {
      id: "S3-1",
      rule: "Baris = bentuk (lingkaran / persegi), Kolom = isi (putih / hitam).",
      gridSize: 2,
      cells: [
        [{ type: "circle", r: 26, fill: "none" }],
        [{ type: "circle", r: 26, fill: "solid" }],
        [{ type: "rect", w: 48, fill: "none" }],
        null
      ],
      options: [
        [{ type: "rect", w: 48, fill: "solid" }],
        [{ type: "circle", r: 26, fill: "solid" }],
        [{ type: "rect", w: 48, fill: "hatch" }],
        [{ type: "poly", sides: 3, r: 26, fill: "solid" }],
        [{ type: "rect", w: 48, fill: "none" }],
        [{ type: "circle", r: 26, fill: "none" }]
      ],
      answer: "A"
    },
    {
      id: "S3-2",
      rule: "Baris = rotasi panah (+90° ke kanan), Kolom = tambah titik di tengah.",
      gridSize: 2,
      cells: [
        [{ type: "arrow", rot: 0 }],
        [{ type: "arrow", rot: 90 }, { type: "dot", cx: 50, cy: 50, r: 5 }],
        [{ type: "arrow", rot: 180 }],
        null
      ],
      options: [
        [{ type: "arrow", rot: 270 }],
        [{ type: "arrow", rot: 180 }, { type: "dot", cx: 50, cy: 50, r: 5 }],
        [{ type: "arrow", rot: 270 }, { type: "dot", cx: 50, cy: 50, r: 5 }],
        [{ type: "arrow", rot: 90 }, { type: "dot", cx: 50, cy: 50, r: 5 }],
        [{ type: "arrow", rot: 0 }, { type: "dot", cx: 50, cy: 50, r: 5 }],
        [{ type: "cross", r: 22 }]
      ],
      answer: "C"
    },
    {
      id: "S3-3",
      rule: "Matriks 3×3: setiap baris memiliki bentuk Lingkaran, Persegi, Segitiga dengan isi Putih, Bergaris, Hitam.",
      gridSize: 3,
      cells: [
        [{ type: "circle", r: 24, fill: "none" }],
        [{ type: "circle", r: 24, fill: "hatch" }],
        [{ type: "circle", r: 24, fill: "solid" }],
        [{ type: "rect", w: 44, fill: "none" }],
        [{ type: "rect", w: 44, fill: "hatch" }],
        [{ type: "rect", w: 44, fill: "solid" }],
        [{ type: "poly", sides: 3, r: 24, fill: "none" }],
        [{ type: "poly", sides: 3, r: 24, fill: "hatch" }],
        null
      ],
      options: [
        [{ type: "poly", sides: 3, r: 24, fill: "none" }],
        [{ type: "poly", sides: 3, r: 24, fill: "solid" }],
        [{ type: "rect", w: 44, fill: "solid" }],
        [{ type: "circle", r: 24, fill: "solid" }],
        [{ type: "poly", sides: 3, r: 24, fill: "hatch" }],
        [{ type: "poly", sides: 4, r: 24, fill: "solid" }]
      ],
      answer: "B"
    },
    {
      id: "S3-4",
      rule: "Jumlah titik bertambah +1 ke kanan dan +1 ke bawah (1,2,3 / 2,3,4 / 3,4,5).",
      gridSize: 3,
      cells: [
        dotsInRow(1), dotsInRow(2), dotsInRow(3),
        dotsInRow(2), dotsInRow(3), dotsInRow(4),
        dotsInRow(3), dotsInRow(4), null
      ],
      options: [
        dotsInRow(3),
        dotsInRow(4),
        dotsInRow(5),
        dotsInRow(6),
        dotsInRow(5, "white"),
        dotsInRow(2)
      ],
      answer: "C"
    },
    {
      id: "S3-5",
      rule: "Sel ke-3 di tiap baris adalah gabungan (overlay) sel ke-1 dan sel ke-2.",
      gridSize: 3,
      cells: [
        [{ type: "line", x1: 22, y1: 50, x2: 78, y2: 50 }],
        [{ type: "line", x1: 50, y1: 22, x2: 50, y2: 78 }],
        [{ type: "cross", r: 28 }],
        [{ type: "circle", r: 28 }],
        [{ type: "dot", r: 7 }],
        [{ type: "circle", r: 28 }, { type: "dot", r: 7 }],
        [{ type: "rect", w: 54 }],
        [{ type: "line", x1: 23, y1: 23, x2: 77, y2: 77 }],
        null
      ],
      options: [
        [{ type: "rect", w: 54 }],
        [{ type: "circle", r: 28 }, { type: "line", x1: 23, y1: 23, x2: 77, y2: 77 }],
        [{ type: "rect", w: 54 }, { type: "cross", r: 26 }],
        [{ type: "rect", w: 54 }, { type: "line", x1: 23, y1: 23, x2: 77, y2: 77 }],
        [{ type: "rect", w: 54 }, { type: "dot", r: 7 }],
        [{ type: "line", x1: 23, y1: 77, x2: 77, y2: 23 }]
      ],
      answer: "D"
    },
    {
      id: "S3-6",
      rule: "Setiap kolom memiliki jumlah garis 1, 2, 3 dengan sudut rotasi berbeda per baris (0°, 45°, 90°).",
      gridSize: 3,
      cells: [
        parallelLines(1, 0), parallelLines(2, 0), parallelLines(3, 0),
        parallelLines(1, 45), parallelLines(2, 45), parallelLines(3, 45),
        parallelLines(1, 90), parallelLines(2, 90), null
      ],
      options: [
        parallelLines(3, 0),
        parallelLines(3, 45),
        parallelLines(2, 90),
        parallelLines(4, 90),
        parallelLines(3, 90),
        parallelLines(1, 90)
      ],
      answer: "E"
    },
    {
      id: "S3-7",
      rule: "Bangun luar sama di tiap baris; bangun dalam berotasi/berganti: titik, silang, lingkaran kecil.",
      gridSize: 3,
      cells: [
        [{ type: "circle", r: 30 }, { type: "dot", r: 5 }],
        [{ type: "circle", r: 30 }, { type: "cross", r: 11 }],
        [{ type: "circle", r: 30 }, { type: "circle", r: 10 }],
        [{ type: "rect", w: 56 }, { type: "dot", r: 5 }],
        [{ type: "rect", w: 56 }, { type: "cross", r: 11 }],
        [{ type: "rect", w: 56 }, { type: "circle", r: 10 }],
        [{ type: "poly", sides: 3, r: 32 }, { type: "dot", r: 5, cy: 55 }],
        [{ type: "poly", sides: 3, r: 32 }, { type: "cross", r: 10, cy: 55 }],
        null
      ],
      options: [
        [{ type: "poly", sides: 3, r: 32 }, { type: "circle", r: 9, cy: 55 }],
        [{ type: "poly", sides: 3, r: 32 }, { type: "dot", r: 5, cy: 55 }],
        [{ type: "rect", w: 56 }, { type: "circle", r: 10 }],
        [{ type: "poly", sides: 3, r: 32 }, { type: "rect", w: 16, cy: 55 }],
        [{ type: "circle", r: 30 }, { type: "circle", r: 10 }],
        [{ type: "poly", sides: 4, r: 32 }, { type: "circle", r: 9 }]
      ],
      answer: "A"
    },
    {
      id: "S3-8",
      rule: "Baris atas/tengah/bawah menggeser posisi titik di sudut persegi (kiri-atas → kanan-atas → kanan-bawah).",
      gridSize: 2,
      cells: [
        [{ type: "rect", w: 54 }, { type: "dot", cx: 28, cy: 28, r: 5.5 }],
        [{ type: "rect", w: 54 }, { type: "dot", cx: 72, cy: 28, r: 5.5 }],
        [{ type: "rect", w: 54 }, { type: "dot", cx: 28, cy: 72, r: 5.5 }],
        null
      ],
      options: [
        [{ type: "rect", w: 54 }, { type: "dot", cx: 28, cy: 28, r: 5.5 }],
        [{ type: "rect", w: 54 }, { type: "dot", cx: 72, cy: 72, r: 5.5 }],
        [{ type: "rect", w: 54 }, { type: "dot", cx: 50, cy: 50, r: 5.5 }],
        [{ type: "rect", w: 54 }, { type: "dot", cx: 72, cy: 28, r: 5.5 }],
        [{ type: "circle", r: 27 }, { type: "dot", cx: 72, cy: 72, r: 5.5 }],
        [{ type: "rect", w: 54 }, { type: "dot", cx: 28, cy: 72, r: 5.5 }]
      ],
      answer: "B"
    },
    {
      id: "S3-9",
      rule: "Setiap baris memuat 1, 2, dan 3 lingkaran konsentris dalam urutan bergeser.",
      gridSize: 3,
      cells: [
        concentricCircles(1), concentricCircles(2), concentricCircles(3),
        concentricCircles(2), concentricCircles(3), concentricCircles(1),
        concentricCircles(3), concentricCircles(1), null
      ],
      options: [
        concentricCircles(1),
        concentricCircles(3),
        concentricCircles(4),
        concentricCircles(2),
        [{ type: "rect", w: 48 }],
        [{ type: "circle", r: 28, fill: "solid" }]
      ],
      answer: "D"
    },
    {
      id: "S3-10",
      rule: "Bendera di tiap baris berputar +90°, dan tiap kolom berubah isi (kosong, bergaris, penuh).",
      gridSize: 3,
      cells: [
        [{ type: "flag", rot: 0, fill: "none" }],
        [{ type: "flag", rot: 90, fill: "hatch" }],
        [{ type: "flag", rot: 180, fill: "solid" }],
        [{ type: "flag", rot: 90, fill: "none" }],
        [{ type: "flag", rot: 180, fill: "hatch" }],
        [{ type: "flag", rot: 270, fill: "solid" }],
        [{ type: "flag", rot: 180, fill: "none" }],
        [{ type: "flag", rot: 270, fill: "hatch" }],
        null
      ],
      options: [
        [{ type: "flag", rot: 0, fill: "none" }],
        [{ type: "flag", rot: 90, fill: "solid" }],
        [{ type: "flag", rot: 0, fill: "solid" }],
        [{ type: "flag", rot: 180, fill: "solid" }],
        [{ type: "flag", rot: 0, fill: "hatch" }],
        [{ type: "flag", rot: 270, fill: "solid" }]
      ],
      answer: "C"
    },
    {
      id: "S3-11",
      rule: "Jumlah sisi poligon pada setiap baris: 3, 4, 5 sisi; ukuran berubah: kecil, sedang, besar.",
      gridSize: 3,
      cells: [
        [{ type: "poly", sides: 3, r: 16 }],
        [{ type: "poly", sides: 4, r: 24, rot: 45 }],
        [{ type: "poly", sides: 5, r: 32 }],
        [{ type: "poly", sides: 4, r: 16, rot: 45 }],
        [{ type: "poly", sides: 5, r: 24 }],
        [{ type: "poly", sides: 3, r: 32 }],
        [{ type: "poly", sides: 5, r: 16 }],
        [{ type: "poly", sides: 3, r: 24 }],
        null
      ],
      options: [
        [{ type: "poly", sides: 4, r: 16, rot: 45 }],
        [{ type: "poly", sides: 4, r: 32, rot: 45 }],
        [{ type: "poly", sides: 5, r: 32 }],
        [{ type: "poly", sides: 6, r: 32 }],
        [{ type: "poly", sides: 3, r: 32 }],
        [{ type: "circle", r: 32 }]
      ],
      answer: "B"
    },
    {
      id: "S3-12",
      rule: "Jari-jari bintang bertambah +1 per kolom, dan posisi rotasi awal bergeser per baris.",
      gridSize: 3,
      cells: [
        starSpokes(2, 0), starSpokes(3, 0), starSpokes(4, 0),
        starSpokes(3, 0), starSpokes(4, 0), starSpokes(5, 0),
        starSpokes(4, 0), starSpokes(5, 0), null
      ],
      options: [
        starSpokes(4, 0),
        starSpokes(5, 0),
        starSpokes(3, 0),
        starSpokes(6, 0),
        [{ type: "circle", r: 28 }],
        starSpokes(2, 0)
      ],
      answer: "D"
    },
    {
      id: "S3-13",
      rule: "Busur menghadap atas/kanan/bawah/kiri; kolom 2 membalik titik putih menjadi hitam.",
      gridSize: 2,
      cells: [
        [{ type: "arc", rot: 0 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "white" }],
        [{ type: "arc", rot: 90 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "solid" }],
        [{ type: "arc", rot: 180 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "white" }],
        null
      ],
      options: [
        [{ type: "arc", rot: 270 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "white" }],
        [{ type: "arc", rot: 180 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "solid" }],
        [{ type: "arc", rot: 0 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "solid" }],
        [{ type: "arc", rot: 90 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "white" }],
        [{ type: "arc", rot: 270 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "solid" }],
        [{ type: "circle", r: 24 }, { type: "dot", cx: 50, cy: 50, r: 6, fill: "solid" }]
      ],
      answer: "E"
    }
  ];

  // =========================================================================
  // SUBTES 4: CONDITIONS / TOPOLOGY (10 Soal, 2.5 Menit = 150 dtk, Pilih 1 A..E)
  // Setiap soal mendefinisikan bangun overlap & titik contoh, di mana hanya 1 opsi
  // yang memiliki irisan ruang dengan kondisi topologi yang persis sama!
  // =========================================================================
  const SUBTEST_4_ITEMS = [
    {
      id: "S4-1",
      rule: "Titik berada di dalam LINGKARAN dan di dalam PERSEGI secara bersamaan.",
      example: [
        { type: "circle", cx: 40, cy: 50, r: 24 },
        { type: "rect", cx: 60, cy: 50, w: 42 },
        { type: "dot", cx: 50, cy: 50, r: 4.5 }
      ],
      options: [
        [{ type: "circle", cx: 28, cy: 50, r: 18 }, { type: "rect", cx: 74, cy: 50, w: 30 }],
        [{ type: "circle", cx: 42, cy: 50, r: 22 }, { type: "rect", cx: 62, cy: 50, w: 40 }],
        [{ type: "circle", cx: 28, cy: 28, r: 16 }, { type: "rect", cx: 70, cy: 70, w: 32 }],
        [{ type: "circle", cx: 50, cy: 24, r: 16 }, { type: "rect", cx: 50, cy: 74, w: 34 }],
        [{ type: "circle", cx: 76, cy: 28, r: 15 }, { type: "rect", cx: 26, cy: 72, w: 30 }]
      ],
      answer: "B"
    },
    {
      id: "S4-2",
      rule: "Titik berada di dalam LINGKARAN, tetapi di LUAR PERSEGI.",
      example: [
        { type: "circle", cx: 44, cy: 50, r: 26 },
        { type: "rect", cx: 62, cy: 50, w: 36 },
        { type: "dot", cx: 28, cy: 50, r: 4.5 }
      ],
      options: [
        [{ type: "rect", cx: 50, cy: 50, w: 72 }, { type: "circle", cx: 50, cy: 50, r: 20 }],
        [{ type: "rect", cx: 50, cy: 50, w: 68 }, { type: "circle", cx: 50, cy: 50, r: 26 }],
        [{ type: "rect", cx: 52, cy: 50, w: 66 }, { type: "circle", cx: 45, cy: 50, r: 18 }],
        [{ type: "circle", cx: 36, cy: 50, r: 24 }, { type: "rect", cx: 62, cy: 50, w: 36 }],
        [{ type: "rect", cx: 50, cy: 50, w: 74 }, { type: "circle", cx: 48, cy: 50, r: 22 }]
      ],
      answer: "D"
    },
    {
      id: "S4-3",
      rule: "Titik berada di dalam LINGKARAN dan SEGITIGA, tetapi di LUAR PERSEGI.",
      example: [
        { type: "circle", cx: 40, cy: 52, r: 24 },
        { type: "poly", sides: 3, cx: 52, cy: 48, r: 28 },
        { type: "rect", cx: 68, cy: 64, w: 36 },
        { type: "dot", cx: 48, cy: 42, r: 4.5 }
      ],
      options: [
        [{ type: "circle", cx: 24, cy: 50, r: 16 }, { type: "poly", sides: 3, cx: 74, cy: 50, r: 18 }, { type: "rect", cx: 50, cy: 50, w: 28 }],
        [{ type: "rect", cx: 50, cy: 50, w: 76 }, { type: "circle", cx: 45, cy: 50, r: 20 }, { type: "poly", sides: 3, cx: 55, cy: 50, r: 20 }],
        [{ type: "circle", cx: 42, cy: 50, r: 24 }, { type: "poly", sides: 3, cx: 56, cy: 48, r: 26 }, { type: "rect", cx: 70, cy: 68, w: 30 }],
        [{ type: "circle", cx: 26, cy: 26, r: 16 }, { type: "poly", sides: 3, cx: 74, cy: 74, r: 16 }, { type: "rect", cx: 50, cy: 50, w: 40 }],
        [{ type: "rect", cx: 50, cy: 50, w: 74 }, { type: "circle", cx: 50, cy: 50, r: 24 }, { type: "poly", sides: 3, cx: 50, cy: 50, r: 22 }]
      ],
      answer: "C"
    },
    {
      id: "S4-4",
      rule: "Titik berada di dalam KETIGA bangun (Lingkaran, Persegi, dan Segitiga).",
      example: [
        { type: "circle", cx: 46, cy: 50, r: 25 },
        { type: "rect", cx: 56, cy: 52, w: 42 },
        { type: "poly", sides: 3, cx: 50, cy: 46, r: 28 },
        { type: "dot", cx: 50, cy: 50, r: 4.5 }
      ],
      options: [
        [{ type: "circle", cx: 48, cy: 50, r: 24 }, { type: "rect", cx: 54, cy: 52, w: 40 }, { type: "poly", sides: 3, cx: 50, cy: 48, r: 26 }],
        [{ type: "circle", cx: 24, cy: 50, r: 16 }, { type: "rect", cx: 54, cy: 50, w: 30 }, { type: "poly", sides: 3, cx: 76, cy: 50, r: 16 }],
        [{ type: "circle", cx: 30, cy: 30, r: 18 }, { type: "rect", cx: 70, cy: 30, w: 30 }, { type: "poly", sides: 3, cx: 50, cy: 72, r: 20 }],
        [{ type: "circle", cx: 26, cy: 50, r: 16 }, { type: "rect", cx: 74, cy: 50, w: 32 }, { type: "poly", sides: 3, cx: 50, cy: 26, r: 16 }],
        [{ type: "circle", cx: 28, cy: 72, r: 16 }, { type: "rect", cx: 72, cy: 72, w: 28 }, { type: "poly", sides: 3, cx: 50, cy: 28, r: 20 }]
      ],
      answer: "A"
    },
    {
      id: "S4-5",
      rule: "Titik berada di dalam SEGITIGA dan di LUAR LINGKARAN serta PERSEGI.",
      example: [
        { type: "poly", sides: 3, cx: 50, cy: 48, r: 32 },
        { type: "circle", cx: 50, cy: 62, r: 16 },
        { type: "rect", cx: 50, cy: 72, w: 34 },
        { type: "dot", cx: 50, cy: 26, r: 4.5 }
      ],
      options: [
        [{ type: "circle", cx: 50, cy: 50, r: 36 }, { type: "poly", sides: 3, cx: 50, cy: 52, r: 22 }, { type: "rect", cx: 50, cy: 60, w: 24 }],
        [{ type: "rect", cx: 50, cy: 50, w: 74 }, { type: "poly", sides: 3, cx: 50, cy: 50, r: 24 }, { type: "circle", cx: 50, cy: 50, r: 14 }],
        [{ type: "circle", cx: 50, cy: 50, r: 38 }, { type: "rect", cx: 50, cy: 50, w: 54 }, { type: "poly", sides: 3, cx: 50, cy: 52, r: 20 }],
        [{ type: "rect", cx: 50, cy: 50, w: 72 }, { type: "circle", cx: 50, cy: 50, r: 32 }, { type: "poly", sides: 3, cx: 50, cy: 52, r: 18 }],
        [{ type: "poly", sides: 3, cx: 50, cy: 48, r: 32 }, { type: "circle", cx: 50, cy: 64, r: 15 }, { type: "rect", cx: 66, cy: 68, w: 28 }]
      ],
      answer: "E"
    },
    {
      id: "S4-6",
      rule: "Titik berada di dalam PERSEGI dan SEGITIGA, tetapi di LUAR LINGKARAN.",
      example: [
        { type: "rect", cx: 46, cy: 54, w: 46 },
        { type: "poly", sides: 3, cx: 54, cy: 48, r: 30 },
        { type: "circle", cx: 28, cy: 68, r: 18 },
        { type: "dot", cx: 54, cy: 48, r: 4.5 }
      ],
      options: [
        [{ type: "circle", cx: 50, cy: 50, r: 38 }, { type: "rect", cx: 50, cy: 50, w: 40 }, { type: "poly", sides: 3, cx: 50, cy: 50, r: 20 }],
        [{ type: "rect", cx: 26, cy: 50, w: 32 }, { type: "poly", sides: 3, cx: 74, cy: 50, r: 18 }, { type: "circle", cx: 50, cy: 50, r: 18 }],
        [{ type: "rect", cx: 48, cy: 54, w: 46 }, { type: "poly", sides: 3, cx: 54, cy: 48, r: 30 }, { type: "circle", cx: 24, cy: 70, r: 16 }],
        [{ type: "circle", cx: 50, cy: 50, r: 36 }, { type: "rect", cx: 50, cy: 52, w: 36 }, { type: "poly", sides: 3, cx: 50, cy: 52, r: 18 }],
        [{ type: "rect", cx: 26, cy: 26, w: 28 }, { type: "poly", sides: 3, cx: 74, cy: 74, r: 16 }, { type: "circle", cx: 50, cy: 50, r: 20 }]
      ],
      answer: "C"
    },
    {
      id: "S4-7",
      rule: "Titik berada di dalam BELAH KETUPAT (diamond) dan LINGKARAN, tetapi di LUAR PERSEGI.",
      example: [
        { type: "poly", sides: 4, cx: 44, cy: 50, r: 28, rot: 45 },
        { type: "circle", cx: 56, cy: 50, r: 24 },
        { type: "rect", cx: 70, cy: 70, w: 30 },
        { type: "dot", cx: 50, cy: 44, r: 4.5 }
      ],
      options: [
        [{ type: "rect", cx: 50, cy: 50, w: 76 }, { type: "poly", sides: 4, cx: 50, cy: 50, r: 22, rot: 45 }, { type: "circle", cx: 50, cy: 50, r: 20 }],
        [{ type: "poly", sides: 4, cx: 24, cy: 50, r: 18, rot: 45 }, { type: "circle", cx: 74, cy: 50, r: 18 }, { type: "rect", cx: 50, cy: 50, w: 26 }],
        [{ type: "rect", cx: 50, cy: 50, w: 74 }, { type: "circle", cx: 50, cy: 50, r: 24 }, { type: "poly", sides: 4, cx: 50, cy: 50, r: 20, rot: 45 }],
        [{ type: "poly", sides: 4, cx: 44, cy: 50, r: 28, rot: 45 }, { type: "circle", cx: 56, cy: 50, r: 24 }, { type: "rect", cx: 72, cy: 72, w: 28 }],
        [{ type: "poly", sides: 4, cx: 26, cy: 26, r: 16, rot: 45 }, { type: "circle", cx: 74, cy: 74, r: 16 }, { type: "rect", cx: 50, cy: 50, w: 34 }]
      ],
      answer: "D"
    },
    {
      id: "S4-8",
      rule: "Titik berada di dalam LINGKARAN BESAR, di LUAR LINGKARAN KECIL dan di LUAR PERSEGI.",
      example: [
        { type: "circle", cx: 50, cy: 50, r: 34 },
        { type: "circle", cx: 50, cy: 50, r: 14 },
        { type: "rect", cx: 66, cy: 50, w: 30 },
        { type: "dot", cx: 26, cy: 50, r: 4.5 }
      ],
      options: [
        [{ type: "rect", cx: 50, cy: 50, w: 76 }, { type: "circle", cx: 50, cy: 50, r: 28 }, { type: "circle", cx: 50, cy: 50, r: 12 }],
        [{ type: "circle", cx: 50, cy: 50, r: 34 }, { type: "circle", cx: 50, cy: 50, r: 14 }, { type: "rect", cx: 68, cy: 50, w: 32 }],
        [{ type: "circle", cx: 50, cy: 50, r: 24 }, { type: "rect", cx: 50, cy: 50, w: 68 }, { type: "circle", cx: 50, cy: 50, r: 10 }],
        [{ type: "rect", cx: 50, cy: 50, w: 72 }, { type: "circle", cx: 50, cy: 50, r: 30 }, { type: "circle", cx: 50, cy: 50, r: 15 }],
        [{ type: "circle", cx: 50, cy: 50, r: 18 }, { type: "rect", cx: 50, cy: 50, w: 60 }, { type: "circle", cx: 50, cy: 50, r: 26 }]
      ],
      answer: "B"
    },
    {
      id: "S4-9",
      rule: "Titik berada di dalam PERSEGI PANJANG dan LINGKARAN, tetapi di LUAR SEGITIGA.",
      example: [
        { type: "rect", cx: 50, cy: 56, w: 64, h: 32 },
        { type: "circle", cx: 38, cy: 50, r: 24 },
        { type: "poly", sides: 3, cx: 64, cy: 40, r: 22 },
        { type: "dot", cx: 34, cy: 56, r: 4.5 }
      ],
      options: [
        [{ type: "rect", cx: 50, cy: 56, w: 64, h: 30 }, { type: "circle", cx: 38, cy: 50, r: 24 }, { type: "poly", sides: 3, cx: 66, cy: 40, r: 22 }],
        [{ type: "poly", sides: 3, cx: 50, cy: 50, r: 42 }, { type: "rect", cx: 50, cy: 56, w: 30, h: 18 }, { type: "circle", cx: 50, cy: 56, r: 12 }],
        [{ type: "rect", cx: 26, cy: 50, w: 28, h: 46 }, { type: "circle", cx: 74, cy: 50, r: 18 }, { type: "poly", sides: 3, cx: 50, cy: 50, r: 18 }],
        [{ type: "poly", sides: 3, cx: 50, cy: 50, r: 44 }, { type: "circle", cx: 50, cy: 54, r: 18 }, { type: "rect", cx: 50, cy: 54, w: 28, h: 16 }],
        [{ type: "rect", cx: 50, cy: 24, w: 50, h: 20 }, { type: "circle", cx: 50, cy: 74, r: 16 }, { type: "poly", sides: 3, cx: 50, cy: 50, r: 16 }]
      ],
      answer: "A"
    },
    {
      id: "S4-10",
      rule: "Titik berada di dalam LINGKARAN, PERSEGI, dan SEGITIGA secara bersamaan (di luar SEGILIMA).",
      example: [
        { type: "circle", cx: 48, cy: 50, r: 26 },
        { type: "rect", cx: 52, cy: 50, w: 42 },
        { type: "poly", sides: 3, cx: 50, cy: 48, r: 28 },
        { type: "poly", sides: 5, cx: 74, cy: 72, r: 16 },
        { type: "dot", cx: 46, cy: 48, r: 4.5 }
      ],
      options: [
        [{ type: "circle", cx: 24, cy: 24, r: 15 }, { type: "rect", cx: 74, cy: 24, w: 26 }, { type: "poly", sides: 3, cx: 24, cy: 74, r: 16 }, { type: "poly", sides: 5, cx: 74, cy: 74, r: 16 }],
        [{ type: "poly", sides: 5, cx: 50, cy: 50, r: 42 }, { type: "circle", cx: 50, cy: 50, r: 24 }, { type: "rect", cx: 50, cy: 50, w: 32 }, { type: "poly", sides: 3, cx: 50, cy: 50, r: 20 }],
        [{ type: "circle", cx: 26, cy: 50, r: 16 }, { type: "rect", cx: 74, cy: 50, w: 28 }, { type: "poly", sides: 3, cx: 50, cy: 26, r: 16 }, { type: "poly", sides: 5, cx: 50, cy: 74, r: 16 }],
        [{ type: "poly", sides: 5, cx: 50, cy: 50, r: 44 }, { type: "circle", cx: 50, cy: 52, r: 22 }, { type: "rect", cx: 50, cy: 52, w: 30 }, { type: "poly", sides: 3, cx: 50, cy: 52, r: 18 }],
        [{ type: "circle", cx: 48, cy: 50, r: 26 }, { type: "rect", cx: 52, cy: 50, w: 42 }, { type: "poly", sides: 3, cx: 50, cy: 48, r: 28 }, { type: "poly", sides: 5, cx: 76, cy: 74, r: 14 }]
      ],
      answer: "E"
    }
  ];

  const CFIT_SUBTESTS = [
    {
      id: "series",
      number: 1,
      title: "Subtes 1: Series (Melanjutkan Pola Seri)",
      shortTitle: "Subtes 1: Series",
      durationSeconds: 180,
      pickCount: 1,
      letters: ["A", "B", "C", "D", "E", "F"],
      instruction: "Perhatikan urutan 3 gambar dari kiri ke kanan. Pilih 1 gambar (A–F) yang paling tepat untuk mengisi kotak tanda tanya (?) di sebelah kanan.",
      items: SUBTEST_1_ITEMS
    },
    {
      id: "classification",
      number: 2,
      title: "Subtes 2: Classification (Mencari 2 Gambar Berbeda)",
      shortTitle: "Subtes 2: Classification",
      durationSeconds: 240,
      pickCount: 2,
      letters: ["A", "B", "C", "D", "E"],
      instruction: "Dari 5 gambar yang tersedia (A–E), terdapat 3 gambar yang mengikuti pola sama dan 2 gambar berbeda. Pilih tepat 2 huruf yang berbeda!",
      items: SUBTEST_2_ITEMS
    },
    {
      id: "matrices",
      number: 3,
      title: "Subtes 3: Matrices (Melengkapi Matriks Gambar)",
      shortTitle: "Subtes 3: Matrices",
      durationSeconds: 180,
      pickCount: 1,
      letters: ["A", "B", "C", "D", "E", "F"],
      instruction: "Perhatikan pola baris dan kolom pada kotak matriks. Pilih 1 gambar (A–F) yang paling tepat untuk melengkapi kotak tanda tanya (?).",
      items: SUBTEST_3_ITEMS
    },
    {
      id: "conditions",
      number: 4,
      title: "Subtes 4: Conditions (Kesamaan Kondisi Titik)",
      shortTitle: "Subtes 4: Conditions",
      durationSeconds: 150,
      pickCount: 1,
      letters: ["A", "B", "C", "D", "E"],
      instruction: "Perhatikan posisi titik hitam pada gambar contoh (berada di dalam/luar bangun tertentu). Pilih 1 gambar (A–E) yang memungkinkan Anda meletakkan titik dengan kondisi sama persis.",
      items: SUBTEST_4_ITEMS
    }
  ];

  window.CFIT_SUBTESTS = CFIT_SUBTESTS;
  window.renderCfitFigureSvg = renderCfitFigureSvg;
})();
