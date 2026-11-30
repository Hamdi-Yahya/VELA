import type { VisualizationResponse } from "./api/analysis";

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "visualisasi_vela"
  );
}

/**
 * Palet publikasi standar ilmiah (terlepas 100% dari tema website / Dark Mode):
 * latar putih murni, teks gelap tajam, grid halus, dan warna data statistik standar (biru/merah ilmiah).
 */
const PUBLICATION_VARS: Record<string, string> = {
  "--bg": "#ffffff",
  "--surface": "#ffffff",
  "--subtle": "#f8fafc",
  "--fg": "#111827",
  "--fg-2": "#1f2937",
  "--muted": "#4b5563",
  "--line": "#e5e7eb",
  "--line-subtle": "#f1f5f9",
  "--line-strong": "#374151",
  "--empiris": "#1d4ed8",
  "--empiris-vivid": "#2563eb",
  "--empiris-bg": "#dbeafe",
  "--empiris-border": "#93c5fd",
  "--literatur": "#b91c1c",
  "--literatur-vivid": "#dc2626",
  "--literatur-bg": "#fee2e2",
  "--literatur-border": "#fca5a5",
  "--critical": "#dc2626",
  "--good": "#059669",
  "--warning": "#d97706",
  "--inverse-bg": "#111827",
  "--inverse-fg": "#ffffff",
};

function resolveCssVarsInSvg(svgText: string, vars: Record<string, string>): string {
  return svgText.replace(/var\((--[a-zA-Z0-9-]+)(?:\s*,\s*([^)]+))?\)/g, (_m, name, fb) => {
    return vars[name] ?? (fb ? fb.trim() : "#2563eb");
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mixRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): string {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * k);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * k);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * k);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Skala warna publikasi divergen (RdBu_r): biru (+), putih (0), merah (−) */
function publicationHeatmapCellColor(val: number | null, maxAbs: number): {
  bg: string;
  fg: string;
} {
  if (val === null || !Number.isFinite(val)) {
    return { bg: "#f1f5f9", fg: "#64748b" };
  }
  const mag = Math.min(1, Math.abs(val) / Math.max(maxAbs, 1e-9));
  const white: [number, number, number] = [255, 255, 255];
  const posBlue: [number, number, number] = [29, 78, 216]; // #1d4ed8
  const negRed: [number, number, number] = [220, 38, 38]; // #dc2626
  const bg = mixRgb(white, val >= 0 ? posBlue : negRed, mag * 0.85);
  const fg = mag >= 0.56 ? "#ffffff" : "#111827";
  return { bg, fg };
}

function formatAxisTick(v: number): string {
  if (!Number.isFinite(v)) return "";
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 10_000) return `${(v / 1_000).toFixed(1)}k`;
  if (Number.isInteger(v)) return String(v);
  return v.toFixed(Math.abs(v) < 10 ? 2 : 1);
}

/** Siapkan klon SVG bersih berstandar publikasi (tanpa hover/tooltip web, warna publikasi putih bersih) */
function buildPublicationSvgClone(
  svgElement: SVGSVGElement,
  width: number,
  height: number
): SVGSVGElement {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  if (!clone.getAttribute("viewBox")) {
    clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }
  clone.style.fontFamily = '"Inter", "Segoe UI", Arial, Helvetica, sans-serif';
  clone.style.background = "#ffffff";

  // Hapus elemen interaktif hover (tooltip cursor / active dot) agar ekspor bersih
  clone
    .querySelectorAll(".recharts-tooltip-cursor, .recharts-active-dot")
    .forEach((el) => el.remove());

  // Pastikan teks tick & label menggunakan font standar terbaca jelas
  clone.querySelectorAll("text").forEach((txt) => {
    if (!txt.getAttribute("font-family")) {
      txt.setAttribute("font-family", "Inter, Segoe UI, Arial, sans-serif");
    }
    if (!txt.getAttribute("fill") || txt.getAttribute("fill") === "currentColor") {
      txt.setAttribute("fill", "#374151");
    }
  });

  // Hapus efek redup dari interaksi klik batang di web agar ekspor bersih & konsisten
  clone.querySelectorAll(".recharts-bar-rectangle path").forEach((barPath) => {
    barPath.setAttribute("fill-opacity", "0.92");
  });

  // Pastikan sumbu X & Y standar statistik (kiri & bawah area plot) selalu tampil tegas di hasil ekspor
  const axisLines = clone.querySelectorAll(".recharts-cartesian-axis-line");
  if (axisLines.length > 0) {
    axisLines.forEach((line) => {
      line.setAttribute("stroke", "#4b5563");
      line.setAttribute("stroke-width", "1.1");
    });
  } else {
    const gridHoriz = clone.querySelectorAll(".recharts-cartesian-grid-horizontal line");
    if (gridHoriz.length > 0) {
      let minX = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      gridHoriz.forEach((ln) => {
        const x1 = Number(ln.getAttribute("x1"));
        const x2 = Number(ln.getAttribute("x2"));
        const y1 = Number(ln.getAttribute("y1"));
        if (Number.isFinite(x1) && Number.isFinite(x2) && Number.isFinite(y1)) {
          minX = Math.min(minX, x1, x2);
          maxX = Math.max(maxX, x1, x2);
          minY = Math.min(minY, y1);
          maxY = Math.max(maxY, y1);
        }
      });
      if (Number.isFinite(minX) && maxX > minX && maxY > minY) {
        const axisGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
        axisGroup.setAttribute("stroke", "#4b5563");
        axisGroup.setAttribute("stroke-width", "1.1");
        const xAxis = document.createElementNS("http://www.w3.org/2000/svg", "line");
        xAxis.setAttribute("x1", String(minX));
        xAxis.setAttribute("y1", String(maxY));
        xAxis.setAttribute("x2", String(maxX));
        xAxis.setAttribute("y2", String(maxY));
        const yAxis = document.createElementNS("http://www.w3.org/2000/svg", "line");
        yAxis.setAttribute("x1", String(minX));
        yAxis.setAttribute("y1", String(minY));
        yAxis.setAttribute("x2", String(minX));
        yAxis.setAttribute("y2", String(maxY));
        axisGroup.appendChild(xAxis);
        axisGroup.appendChild(yAxis);
        clone.appendChild(axisGroup);
      }
    }
  }

  return clone;
}

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Buat SVG vektor standar publikasi untuk Box Plot (tunggal maupun berkelompok) */
function buildBoxPlotPublicationSvg(boxRows: HTMLElement[], title?: string): string {
  const pad = 28;
  const titleHeight = title ? 36 : 0;
  const plotW = 720;
  const rowBlockH = 74;
  const axisH = 34;
  const totalW = plotW + pad * 2;
  const totalH = pad * 2 + titleHeight + boxRows.length * rowBlockH + axisH;

  const firstRow = boxRows[0];
  const gMin = Number.parseFloat(firstRow.getAttribute("data-global-min") ?? "0");
  const gMax = Number.parseFloat(firstRow.getAttribute("data-global-max") ?? "1");
  const span = gMax - gMin || 1;
  const xStart = pad + 16;
  const xEnd = totalW - pad - 16;
  const toX = (v: number) => xStart + ((v - gMin) / span) * (xEnd - xStart);

  const ticks = 5;
  const gridTop = pad + titleHeight;
  const gridBottom = gridTop + boxRows.length * rowBlockH;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" font-family="Inter, Segoe UI, Arial, sans-serif">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
  ];

  if (title) {
    parts.push(
      `<text x="${pad}" y="${pad + 15}" fill="#111827" font-size="15" font-weight="600">${escapeXml(title)}</text>`
    );
  }

  for (let t = 0; t <= ticks; t++) {
    const tv = gMin + (span * t) / ticks;
    const tx = toX(tv).toFixed(2);
    parts.push(
      `<line x1="${tx}" y1="${gridTop + 18}" x2="${tx}" y2="${gridBottom}" stroke="#e5e7eb" stroke-width="0.8" stroke-dasharray="3 3"/>`
    );
  }

  for (let i = 0; i < boxRows.length; i++) {
    const rowEl = boxRows[i];
    const label = rowEl.querySelector<HTMLElement>("[data-boxplot-label]")?.textContent ?? "";
    const stats = rowEl.querySelector<HTMLElement>("[data-boxplot-stats]")?.textContent ?? "";
    const minV = Number.parseFloat(rowEl.getAttribute("data-min") ?? "0");
    const q1V = Number.parseFloat(rowEl.getAttribute("data-q1") ?? "0");
    const medV = Number.parseFloat(rowEl.getAttribute("data-median") ?? "0");
    const q3V = Number.parseFloat(rowEl.getAttribute("data-q3") ?? "0");
    const maxV = Number.parseFloat(rowEl.getAttribute("data-max") ?? "0");
    const outliersRaw = rowEl.getAttribute("data-outliers") ?? "";
    const outliers = outliersRaw
      ? outliersRaw
          .split(",")
          .map((s) => Number(s))
          .filter((n) => Number.isFinite(n))
      : [];

    const y = gridTop + i * rowBlockH;
    const midY = y + 44;
    const boxH = 24;
    const xMin = toX(minV);
    const xQ1 = toX(q1V);
    const xMed = toX(medV);
    const xQ3 = toX(q3V);
    const xMax = toX(maxV);
    const boxW = Math.max(3, xQ3 - xQ1);

    parts.push(
      `<text x="${pad}" y="${y + 14}" fill="#111827" font-size="12" font-weight="600">${escapeXml(label)}</text>`,
      `<text x="${totalW - pad}" y="${y + 14}" text-anchor="end" fill="#4b5563" font-size="10.5">${escapeXml(stats)}</text>`,
      `<line x1="${xMin.toFixed(2)}" y1="${midY}" x2="${xMax.toFixed(2)}" y2="${midY}" stroke="#334155" stroke-width="1.4"/>`,
      `<line x1="${xMin.toFixed(2)}" y1="${midY - 7}" x2="${xMin.toFixed(2)}" y2="${midY + 7}" stroke="#334155" stroke-width="1.4"/>`,
      `<line x1="${xMax.toFixed(2)}" y1="${midY - 7}" x2="${xMax.toFixed(2)}" y2="${midY + 7}" stroke="#334155" stroke-width="1.4"/>`,
      `<rect x="${xQ1.toFixed(2)}" y="${midY - boxH / 2}" width="${boxW.toFixed(2)}" height="${boxH}" fill="#dbeafe" stroke="#2563eb" stroke-width="1.6"/>`,
      `<line x1="${xMed.toFixed(2)}" y1="${midY - boxH / 2}" x2="${xMed.toFixed(2)}" y2="${midY + boxH / 2}" stroke="#1e3a8a" stroke-width="2.4"/>`
    );

    for (const ov of outliers.slice(0, 30)) {
      parts.push(
        `<circle cx="${toX(ov).toFixed(2)}" cy="${midY}" r="3.6" fill="#ffffff" stroke="#dc2626" stroke-width="1.4"/>`
      );
    }
  }

  parts.push(
    `<line x1="${xStart}" y1="${gridBottom + 4}" x2="${xEnd}" y2="${gridBottom + 4}" stroke="#64748b" stroke-width="1"/>`
  );
  for (let t = 0; t <= ticks; t++) {
    const tv = gMin + (span * t) / ticks;
    const tx = toX(tv).toFixed(2);
    parts.push(
      `<line x1="${tx}" y1="${gridBottom + 4}" x2="${tx}" y2="${gridBottom + 9}" stroke="#64748b" stroke-width="1"/>`,
      `<text x="${tx}" y="${gridBottom + 22}" text-anchor="middle" fill="#4b5563" font-size="10.5">${escapeXml(formatAxisTick(tv))}</text>`
    );
  }

  parts.push("</svg>");
  return parts.join("");
}

/** Buat SVG vektor standar publikasi untuk Heatmap Matriks (divergen RdBu_r / sekuensial biru) */
function buildHeatmapPublicationSvg(table: HTMLTableElement, title?: string): string | null {
  const colHeaders = Array.from(table.querySelectorAll("thead th"))
    .slice(1)
    .map((el) => el.textContent?.trim() ?? "");
  const bodyRows = Array.from(table.querySelectorAll("tbody tr"));
  if (!colHeaders.length || !bodyRows.length) return null;

  const maxAbsAttr = Number.parseFloat(table.getAttribute("data-max-abs") ?? "1");
  const maxAbs = Number.isFinite(maxAbsAttr) && maxAbsAttr > 0 ? maxAbsAttr : 1;

  let hasNegative = false;
  bodyRows.forEach((tr) => {
    tr.querySelectorAll("td").forEach((td) => {
      const n = Number(td.getAttribute("data-val"));
      if (Number.isFinite(n) && n < 0) hasNegative = true;
    });
  });

  const pad = 28;
  const titleHeight = title ? 36 : 0;
  const rowHeaderW = 148;
  const cellW = 74;
  const cellH = 32;
  const headerH = 36;
  const legendH = 44;
  const totalW = Math.max(460, pad * 2 + rowHeaderW + colHeaders.length * cellW);
  const totalH = pad * 2 + titleHeight + headerH + bodyRows.length * cellH + legendH;
  const startY = pad + titleHeight;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" font-family="Inter, Segoe UI, Arial, sans-serif">`,
    `<defs><linearGradient id="velaPubGrad" x1="0%" y1="0%" x2="100%" y2="0%">${
      hasNegative
        ? '<stop offset="0%" stop-color="#dc2626"/><stop offset="50%" stop-color="#ffffff"/><stop offset="100%" stop-color="#1d4ed8"/>'
        : '<stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#1d4ed8"/>'
    }</linearGradient></defs>`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
  ];

  if (title) {
    parts.push(
      `<text x="${pad}" y="${pad + 15}" fill="#111827" font-size="15" font-weight="600">${escapeXml(title)}</text>`
    );
  }

  parts.push(
    `<rect x="${pad}" y="${startY}" width="${rowHeaderW + colHeaders.length * cellW}" height="${headerH}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.75"/>`,
    `<text x="${pad + 8}" y="${startY + 22}" fill="#4b5563" font-size="11" font-weight="600">Variabel</text>`
  );

  colHeaders.forEach((col, cIdx) => {
    const x = pad + rowHeaderW + cIdx * cellW + cellW - 8;
    const lbl = col.length > 10 ? `${col.slice(0, 9)}…` : col;
    parts.push(
      `<text x="${x}" y="${startY + 22}" text-anchor="end" fill="#1f2937" font-size="11" font-weight="600">${escapeXml(lbl)}</text>`
    );
  });

  bodyRows.forEach((tr, rIdx) => {
    const y = startY + headerH + rIdx * cellH;
    const thText = tr.querySelector("th")?.textContent?.trim() ?? "";
    const rowLbl = thText.length > 19 ? `${thText.slice(0, 18)}…` : thText;

    parts.push(
      `<rect x="${pad}" y="${y}" width="${rowHeaderW}" height="${cellH}" fill="#ffffff" stroke="#e5e7eb" stroke-width="0.6"/>`,
      `<text x="${pad + 8}" y="${y + 20}" fill="#111827" font-size="11" font-weight="500">${escapeXml(rowLbl)}</text>`
    );

    Array.from(tr.querySelectorAll("td")).forEach((td, cIdx) => {
      const rawVal = td.getAttribute("data-val");
      const parsed = rawVal !== null && rawVal !== "" ? Number(rawVal) : Number.NaN;
      const val = Number.isFinite(parsed) ? parsed : null;
      const colors = publicationHeatmapCellColor(val, maxAbs);
      const cx = pad + rowHeaderW + cIdx * cellW;
      parts.push(
        `<rect x="${cx}" y="${y}" width="${cellW}" height="${cellH}" fill="${colors.bg}" stroke="#e2e8f0" stroke-width="0.6"/>`,
        `<text x="${cx + cellW - 8}" y="${y + 20}" text-anchor="end" fill="${colors.fg}" font-size="11" font-weight="600" font-family="Consolas, SFMono-Regular, monospace">${escapeXml(td.textContent?.trim() ?? "—")}</text>`
      );
    });
  });

  const legendY = startY + headerH + bodyRows.length * cellH + 16;
  const barW = Math.min(260, totalW - pad * 2 - 140);
  const barX = pad + 60;
  parts.push(
    `<rect x="${barX}" y="${legendY}" width="${barW}" height="10" fill="url(#velaPubGrad)" stroke="#cbd5e1" stroke-width="0.8"/>`,
    `<text x="${barX - 8}" y="${legendY + 9}" text-anchor="end" fill="#4b5563" font-size="10">${escapeXml(hasNegative ? `−${formatAxisTick(maxAbs)}` : "0")}</text>`,
    hasNegative
      ? `<text x="${barX + barW / 2}" y="${legendY + 23}" text-anchor="middle" fill="#4b5563" font-size="10">0</text>`
      : "",
    `<text x="${barX + barW + 8}" y="${legendY + 9}" fill="#4b5563" font-size="10">${escapeXml(hasNegative ? `+${formatAxisTick(maxAbs)}` : formatAxisTick(maxAbs))}</text>`,
    "</svg>"
  );
  return parts.join("");
}

function loadSvgImage(
  svgElement: SVGSVGElement,
  width: number,
  height: number
): Promise<HTMLImageElement> {
  const clone = buildPublicationSvgClone(svgElement, width, height);
  const serialized = resolveCssVarsInSvg(
    new XMLSerializer().serializeToString(clone),
    PUBLICATION_VARS
  );
  const svgBlob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(svgUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(svgUrl);
      reject(err);
    };
    img.src = svgUrl;
  });
}

/** Ekspor grafik SVG langsung sebagai file vektor .svg berstandar publikasi (latar putih bersih) */
export function downloadChartAsSvg(
  container: HTMLElement | null,
  filename: string,
  title?: string
): boolean {
  if (!container) return false;

  // 1. Box Plot vektor berstandar publikasi (tunggal maupun berkelompok)
  const boxRows = Array.from(container.querySelectorAll<HTMLElement>("[data-boxplot-row]"));
  if (boxRows.length > 0) {
    const svgText = buildBoxPlotPublicationSvg(boxRows, title);
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    triggerDownload(blob, `${sanitizeFilename(filename)}.svg`);
    return true;
  }

  // 2. Heatmap matriks vektor berstandar publikasi
  const table = container.querySelector("table");
  const hasRechartsSvg = !!container.querySelector("svg.recharts-surface");
  if (table && !hasRechartsSvg) {
    const svgText = buildHeatmapPublicationSvg(table, title);
    if (!svgText) return false;
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    triggerDownload(blob, `${sanitizeFilename(filename)}.svg`);
    return true;
  }

  // 3. Recharts SVG standar publikasi
  const primarySvg =
    container.querySelector<SVGSVGElement>("svg.recharts-surface") ??
    container.querySelector<SVGSVGElement>("svg");
  if (!primarySvg) return false;

  const rect = primarySvg.getBoundingClientRect();
  const chartW = Math.max(480, Math.round(rect.width) || 720);
  const chartH = Math.max(200, Math.round(rect.height) || 320);
  const pad = 24;
  const titleH = title ? 32 : 0;
  const totalW = chartW + pad * 2;
  const totalH = chartH + pad * 2 + titleH;

  const innerClone = buildPublicationSvgClone(primarySvg, chartW, chartH);
  innerClone.setAttribute("x", String(pad));
  innerClone.setAttribute("y", String(pad + titleH));

  const wrapper = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  wrapper.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  wrapper.setAttribute("width", String(totalW));
  wrapper.setAttribute("height", String(totalH));
  wrapper.setAttribute("viewBox", `0 0 ${totalW} ${totalH}`);

  const bgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bgRect.setAttribute("width", "100%");
  bgRect.setAttribute("height", "100%");
  bgRect.setAttribute("fill", "#ffffff");
  wrapper.appendChild(bgRect);

  if (title) {
    const titleEl = document.createElementNS("http://www.w3.org/2000/svg", "text");
    titleEl.setAttribute("x", String(pad));
    titleEl.setAttribute("y", String(pad + 15));
    titleEl.setAttribute("fill", "#111827");
    titleEl.setAttribute("font-size", "14");
    titleEl.setAttribute("font-weight", "600");
    titleEl.setAttribute("font-family", "Inter, Segoe UI, Arial, sans-serif");
    titleEl.textContent = title;
    wrapper.appendChild(titleEl);
  }

  wrapper.appendChild(innerClone);

  const serialized = resolveCssVarsInSvg(
    new XMLSerializer().serializeToString(wrapper),
    PUBLICATION_VARS
  );
  const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
  triggerDownload(blob, `${sanitizeFilename(filename)}.svg`);
  return true;
}

/** Ekspor grafik SVG, Box Plot, atau Heatmap tabel ke PNG 3x (300 DPI standar publikasi, latar putih murni) */
export async function downloadChartAsPng(
  container: HTMLElement | null,
  filename: string,
  title?: string
): Promise<boolean> {
  if (!container) return false;
  const bg = "#ffffff";
  const fg = "#111827";
  const muted = "#4b5563";
  const line = "#e5e7eb";
  const scale = 3;
  const pad = 28;
  const titleHeight = title ? 36 : 0;

  const table = container.querySelector("table");
  const hasRechartsSvg = !!container.querySelector("svg.recharts-surface");
  const svgs = Array.from(container.querySelectorAll("svg"));

  // 1. Heatmap Matriks Korelasi / Kovarians / Cramér's V (skala publikasi divergen RdBu_r + colorbar)
  if (table && !hasRechartsSvg && svgs.length === 0) {
    const colHeaders = Array.from(table.querySelectorAll("thead th"))
      .slice(1)
      .map((el) => el.textContent?.trim() ?? "");
    const bodyRows = Array.from(table.querySelectorAll("tbody tr"));
    if (!colHeaders.length || !bodyRows.length) return false;

    const maxAbsAttr = Number.parseFloat(
      table.getAttribute("data-max-abs") ?? "1"
    );
    const maxAbs = Number.isFinite(maxAbsAttr) && maxAbsAttr > 0 ? maxAbsAttr : 1;

    const rowHeaderW = 148;
    const cellW = 74;
    const cellH = 32;
    const headerH = 36;
    const legendH = 44;
    const totalW = Math.max(460, pad * 2 + rowHeaderW + colHeaders.length * cellW);
    const totalH = pad * 2 + titleHeight + headerH + bodyRows.length * cellH + legendH;

    const canvas = document.createElement("canvas");
    canvas.width = totalW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.scale(scale, scale);

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, totalW, totalH);

    if (title) {
      ctx.font = '600 15px "Inter", "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = fg;
      ctx.textAlign = "left";
      ctx.fillText(title, pad, pad + 15);
    }

    const startY = pad + titleHeight;
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(pad, startY, rowHeaderW + colHeaders.length * cellW, headerH);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 0.75;
    ctx.strokeRect(pad, startY, rowHeaderW + colHeaders.length * cellW, headerH);

    ctx.font = '600 11px "Inter", "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = muted;
    ctx.textAlign = "left";
    ctx.fillText("Variabel", pad + 8, startY + 22);

    colHeaders.forEach((col, cIdx) => {
      const x = pad + rowHeaderW + cIdx * cellW + cellW - 8;
      ctx.textAlign = "right";
      ctx.fillStyle = "#1f2937";
      ctx.fillText(col.length > 10 ? `${col.slice(0, 9)}…` : col, x, startY + 22);
    });

    bodyRows.forEach((tr, rIdx) => {
      const y = startY + headerH + rIdx * cellH;
      const thText = tr.querySelector("th")?.textContent?.trim() ?? "";

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(pad, y, rowHeaderW, cellH);
      ctx.strokeStyle = line;
      ctx.lineWidth = 0.6;
      ctx.strokeRect(pad, y, rowHeaderW, cellH);

      ctx.textAlign = "left";
      ctx.font = '500 11px "Inter", "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = fg;
      ctx.fillText(thText.length > 19 ? `${thText.slice(0, 18)}…` : thText, pad + 8, y + 20);

      const cells = Array.from(tr.querySelectorAll("td"));
      cells.forEach((td, cIdx) => {
        const rawVal = td.getAttribute("data-val");
        const parsed = rawVal !== null && rawVal !== "" ? Number(rawVal) : Number.NaN;
        const val = Number.isFinite(parsed) ? parsed : null;
        const colors = publicationHeatmapCellColor(val, maxAbs);

        const cx = pad + rowHeaderW + cIdx * cellW;
        ctx.fillStyle = colors.bg;
        ctx.fillRect(cx, y, cellW, cellH);
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 0.6;
        ctx.strokeRect(cx, y, cellW, cellH);

        ctx.fillStyle = colors.fg;
        ctx.textAlign = "right";
        ctx.font = '600 11px "Consolas", "SFMono-Regular", monospace';
        ctx.fillText(td.textContent?.trim() ?? "—", cx + cellW - 8, y + 20);
      });
    });

    // Colorbar skala standar publikasi di bagian bawah (divergen RdBu_r jika ada nilai negatif, sekuensial biru jika non-negatif)
    let hasNegativeCell = false;
    bodyRows.forEach((tr) => {
      tr.querySelectorAll("td").forEach((td) => {
        const n = Number(td.getAttribute("data-val"));
        if (Number.isFinite(n) && n < 0) hasNegativeCell = true;
      });
    });

    const legendY = startY + headerH + bodyRows.length * cellH + 16;
    const barW = Math.min(260, totalW - pad * 2 - 140);
    const barX = pad + 60;
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    if (hasNegativeCell) {
      grad.addColorStop(0, "#dc2626");
      grad.addColorStop(0.5, "#ffffff");
      grad.addColorStop(1, "#1d4ed8");
    } else {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#1d4ed8");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(barX, legendY, barW, 10);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(barX, legendY, barW, 10);

    ctx.font = '500 10px "Inter", Arial, sans-serif';
    ctx.fillStyle = muted;
    ctx.textAlign = "right";
    ctx.fillText(hasNegativeCell ? `−${formatAxisTick(maxAbs)}` : "0", barX - 8, legendY + 9);
    if (hasNegativeCell) {
      ctx.textAlign = "center";
      ctx.fillText("0", barX + barW / 2, legendY + 23);
    }
    ctx.textAlign = "left";
    ctx.fillText(
      hasNegativeCell ? `+${formatAxisTick(maxAbs)}` : formatAxisTick(maxAbs),
      barX + barW + 8,
      legendY + 9
    );

    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) return false;
    triggerDownload(blob, `${sanitizeFilename(filename)}.png`);
    return true;
  }

  // 2. Box Plot Standar Publikasi (digambar vektor presisi + sumbu numerik bersih)
  const boxRows = Array.from(container.querySelectorAll<HTMLElement>("[data-boxplot-row]"));
  if (boxRows.length > 0) {
    const plotW = 720;
    const rowBlockH = 74;
    const axisH = 34;
    const totalW = plotW + pad * 2;
    const totalH = pad * 2 + titleHeight + boxRows.length * rowBlockH + axisH;

    const canvas = document.createElement("canvas");
    canvas.width = totalW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.scale(scale, scale);

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, totalW, totalH);

    if (title) {
      ctx.fillStyle = fg;
      ctx.font = '600 15px "Inter", "Segoe UI", Arial, sans-serif';
      ctx.textAlign = "left";
      ctx.fillText(title, pad, pad + 15);
    }

    const firstRow = boxRows[0];
    const gMin = Number.parseFloat(firstRow.getAttribute("data-global-min") ?? "0");
    const gMax = Number.parseFloat(firstRow.getAttribute("data-global-max") ?? "1");
    const span = gMax - gMin || 1;
    const xStart = pad + 16;
    const xEnd = totalW - pad - 16;
    const toX = (v: number) => xStart + ((v - gMin) / span) * (xEnd - xStart);

    // Garis grid vertikal halus
    const ticks = 5;
    const gridTop = pad + titleHeight;
    const gridBottom = gridTop + boxRows.length * rowBlockH;
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3, 3]);
    for (let t = 0; t <= ticks; t++) {
      const tv = gMin + (span * t) / ticks;
      const tx = toX(tv);
      ctx.beginPath();
      ctx.moveTo(tx, gridTop + 18);
      ctx.lineTo(tx, gridBottom);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (let i = 0; i < boxRows.length; i++) {
      const rowEl = boxRows[i];
      const label = rowEl.querySelector<HTMLElement>("[data-boxplot-label]")?.textContent ?? "";
      const stats = rowEl.querySelector<HTMLElement>("[data-boxplot-stats]")?.textContent ?? "";
      const minV = Number.parseFloat(rowEl.getAttribute("data-min") ?? "0");
      const q1V = Number.parseFloat(rowEl.getAttribute("data-q1") ?? "0");
      const medV = Number.parseFloat(rowEl.getAttribute("data-median") ?? "0");
      const q3V = Number.parseFloat(rowEl.getAttribute("data-q3") ?? "0");
      const maxV = Number.parseFloat(rowEl.getAttribute("data-max") ?? "0");
      const outliersRaw = rowEl.getAttribute("data-outliers") ?? "";
      const outliers = outliersRaw
        ? outliersRaw
            .split(",")
            .map((s) => Number(s))
            .filter((n) => Number.isFinite(n))
        : [];

      const y = gridTop + i * rowBlockH;
      ctx.fillStyle = fg;
      ctx.font = '600 12px "Inter", "Segoe UI", Arial, sans-serif';
      ctx.textAlign = "left";
      ctx.fillText(label, pad, y + 14);

      ctx.fillStyle = muted;
      ctx.font = '400 10.5px "Inter", "Segoe UI", Arial, sans-serif';
      ctx.textAlign = "right";
      ctx.fillText(stats, totalW - pad, y + 14);

      const midY = y + 44;
      const boxH = 24;
      const xMin = toX(minV);
      const xQ1 = toX(q1V);
      const xMed = toX(medV);
      const xQ3 = toX(q3V);
      const xMax = toX(maxV);

      // Whisker line & caps
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(xMin, midY);
      ctx.lineTo(xMax, midY);
      ctx.moveTo(xMin, midY - 7);
      ctx.lineTo(xMin, midY + 7);
      ctx.moveTo(xMax, midY - 7);
      ctx.lineTo(xMax, midY + 7);
      ctx.stroke();

      // IQR Box
      ctx.fillStyle = "#dbeafe";
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 1.6;
      const boxW = Math.max(3, xQ3 - xQ1);
      ctx.fillRect(xQ1, midY - boxH / 2, boxW, boxH);
      ctx.strokeRect(xQ1, midY - boxH / 2, boxW, boxH);

      // Median line
      ctx.strokeStyle = "#1e3a8a";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(xMed, midY - boxH / 2);
      ctx.lineTo(xMed, midY + boxH / 2);
      ctx.stroke();

      // Outliers (bulat presisi tanpa distorsi)
      for (const ov of outliers.slice(0, 30)) {
        const ox = toX(ov);
        ctx.beginPath();
        ctx.arc(ox, midY, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // Sumbu X numerik di bawah
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xStart, gridBottom + 4);
    ctx.lineTo(xEnd, gridBottom + 4);
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = '500 10.5px "Inter", Arial, sans-serif';
    ctx.textAlign = "center";
    for (let t = 0; t <= ticks; t++) {
      const tv = gMin + (span * t) / ticks;
      const tx = toX(tv);
      ctx.beginPath();
      ctx.moveTo(tx, gridBottom + 4);
      ctx.lineTo(tx, gridBottom + 9);
      ctx.stroke();
      ctx.fillText(formatAxisTick(tv), tx, gridBottom + 22);
    }

    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) return false;
    triggerDownload(blob, `${sanitizeFilename(filename)}.png`);
    return true;
  }

  // 3. Recharts SVG (Histogram, Bar, Line/ECDF, Density/KDE, Scatter, Q-Q Plot)
  const primarySvg =
    container.querySelector<SVGSVGElement>("svg.recharts-surface") ??
    container.querySelector<SVGSVGElement>("svg");
  if (!primarySvg) return false;

  const rect = primarySvg.getBoundingClientRect();
  const width = Math.max(480, Math.round(rect.width) || 720);
  const height = Math.max(220, Math.round(rect.height) || 320);
  const img = await loadSvgImage(primarySvg, width, height);

  const totalW = width + pad * 2;
  const totalH = height + pad * 2 + titleHeight;
  const canvas = document.createElement("canvas");
  canvas.width = totalW * scale;
  canvas.height = totalH * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.scale(scale, scale);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, totalW, totalH);
  if (title) {
    ctx.fillStyle = fg;
    ctx.font = '600 15px "Inter", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(title, pad, pad + 15);
  }
  ctx.drawImage(img, pad, pad + titleHeight, width, height);

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
  if (!blob) return false;
  triggerDownload(blob, `${sanitizeFilename(filename)}.png`);
  return true;
}

/** Ekspor data di balik visualisasi aktif sebagai file CSV */
export function downloadVisualizationCsv(
  viz: VisualizationResponse,
  datasetFilename: string
): boolean {
  const stem = datasetFilename.replace(/\.[^.]+$/, "");
  let lines: string[] = [];

  if (viz.bins?.length) {
    lines = ["label,count", ...viz.bins.map((b) => `"${b.label.replaceAll('"', '""')}",${b.count}`)];
  } else if (viz.points?.length) {
    lines = ["x,y", ...viz.points.map((p) => `${p.x},${p.y}`)];
  } else if (viz.box) {
    const b = viz.box;
    lines = [
      "label,count,min,q1,median,q3,max,outliers_count",
      `"${b.label.replaceAll('"', '""')}",${b.count},${b.min},${b.q1},${b.median},${b.q3},${b.max},${(b.outliers ?? []).length}`,
    ];
  } else if (viz.boxes?.length) {
    lines = [
      "label,count,min,q1,median,q3,max,outliers_count",
      ...viz.boxes.map(
        (b) =>
          `"${b.label.replaceAll('"', '""')}",${b.count},${b.min},${b.q1},${b.median},${b.q3},${b.max},${(b.outliers ?? []).length}`
      ),
    ];
  } else if (viz.matrix?.columns.length) {
    lines = [
      ["kolom", ...viz.matrix.columns].map((c) => `"${c.replaceAll('"', '""')}"`).join(","),
      ...viz.matrix.columns.map((rowCol, idx) =>
        [
          `"${rowCol.replaceAll('"', '""')}"`,
          ...(viz.matrix!.values[idx] ?? []).map((v) => (v === null ? "" : String(v))),
        ].join(",")
      ),
    ];
  }

  if (!lines.length) return false;
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  triggerDownload(blob, `${sanitizeFilename(`${stem}_${viz.chart_type}`)}.csv`);
  return true;
}
