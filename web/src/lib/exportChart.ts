import type { VisualizationResponse } from "./api/analysis";

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "visualisasi_dora"
  );
}

function getCssVarMap(): Record<string, string> {
  const cs = getComputedStyle(document.documentElement);
  const vars = [
    "--surface",
    "--surface-elevated",
    "--subtle",
    "--fg",
    "--fg-2",
    "--muted",
    "--line",
    "--line-strong",
    "--accent",
    "--accent-hover",
    "--accent-soft",
    "--accent-border",
    "--critical",
    "--good",
    "--warning",
    "--info",
    "--inverse-fg",
    "--chart-1",
    "--chart-2",
    "--chart-3",
    "--chart-4",
    "--chart-5",
    "--chart-6",
  ];
  const map: Record<string, string> = {};
  for (const v of vars) {
    const val = cs.getPropertyValue(v).trim();
    if (val) map[v] = val;
  }
  if (!map["--surface"]) map["--surface"] = "#ffffff";
  if (!map["--fg"]) map["--fg"] = "#0f172a";
  if (!map["--fg-2"]) map["--fg-2"] = "#334155";
  if (!map["--muted"]) map["--muted"] = "#64748b";
  if (!map["--line"]) map["--line"] = "#e2e7f0";
  if (!map["--accent"]) map["--accent"] = "#4f46e5";
  if (!map["--chart-1"]) map["--chart-1"] = "#4f46e5";
  if (!map["--critical"]) map["--critical"] = "#dc2626";
  return map;
}

function resolveCssVarsInSvg(svgText: string, vars: Record<string, string>): string {
  return svgText.replace(/var\((--[a-zA-Z0-9-]+)(?:\s*,\s*([^)]+))?\)/g, (_m, name, fb) => {
    return vars[name] ?? (fb ? fb.trim() : "#4f46e5");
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

function loadSvgImage(
  svgElement: SVGSVGElement,
  width: number,
  height: number,
  vars: Record<string, string>
): Promise<HTMLImageElement> {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  if (!clone.getAttribute("viewBox")) {
    clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }
  const serialized = resolveCssVarsInSvg(new XMLSerializer().serializeToString(clone), vars);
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

/** Ekspor grafik SVG langsung sebagai file .svg vektor bersih */
export function downloadChartAsSvg(
  container: HTMLElement | null,
  filename: string
): boolean {
  if (!container) return false;
  const primarySvg =
    container.querySelector<SVGSVGElement>("svg.recharts-surface") ??
    container.querySelector<SVGSVGElement>("svg");
  if (!primarySvg) return false;

  const vars = getCssVarMap();
  const rect = primarySvg.getBoundingClientRect();
  const width = Math.max(320, Math.round(rect.width) || 680);
  const height = Math.max(120, Math.round(rect.height) || 300);

  const clone = primarySvg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  if (!clone.getAttribute("viewBox")) {
    clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }

  // Tambahkan latar belakang solid sesuai tema aktif
  const bgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bgRect.setAttribute("width", "100%");
  bgRect.setAttribute("height", "100%");
  bgRect.setAttribute("fill", vars["--surface"]);
  clone.insertBefore(bgRect, clone.firstChild);

  const serialized = resolveCssVarsInSvg(new XMLSerializer().serializeToString(clone), vars);
  const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
  triggerDownload(blob, `${sanitizeFilename(filename)}.svg`);
  return true;
}

/**
 * Ekspor grafik SVG, Box Plot multi-baris, atau Heatmap tabel ke file PNG resolusi tinggi (2x).
 */
export async function downloadChartAsPng(
  container: HTMLElement | null,
  filename: string,
  title?: string
): Promise<boolean> {
  if (!container) return false;
  const vars = getCssVarMap();
  const bg = vars["--surface"];
  const fg = vars["--fg"];
  const muted = vars["--muted"];
  const line = vars["--line"];
  const scale = 2;
  const pad = 20;
  const titleHeight = title ? 32 : 0;

  // Kasus 1: Heatmap table
  const table = container.querySelector("table");
  const hasRechartsSvg = !!container.querySelector("svg.recharts-surface");
  const svgs = Array.from(container.querySelectorAll("svg"));

  if (table && !hasRechartsSvg && svgs.length === 0) {
    const colHeaders = Array.from(table.querySelectorAll("thead th"))
      .slice(1)
      .map((el) => el.textContent?.trim() ?? "");
    const bodyRows = Array.from(table.querySelectorAll("tbody tr"));
    if (!colHeaders.length || !bodyRows.length) return false;

    const rowHeaderW = 140;
    const cellW = 72;
    const cellH = 30;
    const headerH = 34;
    const totalW = pad * 2 + rowHeaderW + colHeaders.length * cellW;
    const totalH = pad * 2 + titleHeight + headerH + bodyRows.length * cellH;

    const canvas = document.createElement("canvas");
    canvas.width = totalW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.scale(scale, scale);

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, totalW, totalH);
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = fg;
    if (title) ctx.fillText(title, pad, pad + 14);

    const startY = pad + titleHeight;
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = muted;
    ctx.textAlign = "left";
    ctx.fillText("Kolom", pad + 6, startY + 21);

    colHeaders.forEach((col, cIdx) => {
      const x = pad + rowHeaderW + cIdx * cellW + cellW - 6;
      ctx.textAlign = "right";
      ctx.fillText(col.slice(0, 10), x, startY + 21);
    });

    bodyRows.forEach((tr, rIdx) => {
      const y = startY + headerH + rIdx * cellH;
      const thText = tr.querySelector("th")?.textContent?.trim() ?? "";
      ctx.textAlign = "left";
      ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = fg;
      ctx.fillText(thText.slice(0, 18), pad + 6, y + 19);

      const cells = Array.from(tr.querySelectorAll("td"));
      cells.forEach((td, cIdx) => {
        const cs = getComputedStyle(td);
        const cx = pad + rowHeaderW + cIdx * cellW;
        ctx.fillStyle = cs.backgroundColor || bg;
        ctx.fillRect(cx, y, cellW, cellH);
        ctx.strokeStyle = line;
        ctx.lineWidth = 0.5;
        ctx.strokeRect(cx, y, cellW, cellH);
        ctx.fillStyle = cs.color || fg;
        ctx.textAlign = "right";
        ctx.font = '500 11px "Plus Jakarta Sans", monospace';
        ctx.fillText(td.textContent?.trim() ?? "", cx + cellW - 6, y + 19);
      });
    });

    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) return false;
    triggerDownload(blob, `${sanitizeFilename(filename)}.png`);
    return true;
  }

  // Kasus 2: Multi-row Box Plot
  const boxRows = Array.from(container.querySelectorAll<HTMLElement>("[data-boxplot-row]"));
  if (boxRows.length > 0) {
    const firstSvg = boxRows[0].querySelector("svg");
    const width = Math.max(640, firstSvg?.getBoundingClientRect().width || 680);
    const rowBlockH = 68;
    const totalW = width + pad * 2;
    const totalH = pad * 2 + titleHeight + boxRows.length * rowBlockH;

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
      ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(title, pad, pad + 14);
    }

    for (let i = 0; i < boxRows.length; i++) {
      const rowEl = boxRows[i];
      const labelEl = rowEl.querySelector<HTMLElement>("[data-boxplot-label]");
      const statsEl = rowEl.querySelector<HTMLElement>("[data-boxplot-stats]");
      const svgEl = rowEl.querySelector("svg");
      const y = pad + titleHeight + i * rowBlockH;

      ctx.fillStyle = fg;
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.fillText(labelEl?.textContent ?? "", pad, y + 14);

      ctx.fillStyle = muted;
      ctx.font = '400 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = "right";
      ctx.fillText(statsEl?.textContent ?? "", totalW - pad, y + 14);

      if (svgEl) {
        const svgRect = svgEl.getBoundingClientRect();
        const svgW = Math.max(300, svgRect.width || width);
        const svgH = Math.max(28, svgRect.height || 36);
        const img = await loadSvgImage(svgEl, svgW, svgH, vars);
        ctx.drawImage(img, pad, y + 22, width, svgH);
      }
    }

    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) return false;
    triggerDownload(blob, `${sanitizeFilename(filename)}.png`);
    return true;
  }

  // Kasus 3: Single Recharts SVG
  const primarySvg =
    container.querySelector<SVGSVGElement>("svg.recharts-surface") ??
    container.querySelector<SVGSVGElement>("svg");
  if (!primarySvg) return false;

  const rect = primarySvg.getBoundingClientRect();
  const width = Math.max(320, Math.round(rect.width) || 680);
  const height = Math.max(200, Math.round(rect.height) || 300);
  const img = await loadSvgImage(primarySvg, width, height, vars);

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
    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(title, pad, pad + 14);
  }
  ctx.drawImage(img, pad, pad + titleHeight, width, height);

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
  if (!blob) return false;
  triggerDownload(blob, `${sanitizeFilename(filename)}.png`);
  return true;
}

/** Ekspor data numerik/kategori di balik visualisasi aktif sebagai file CSV. */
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
      `"${b.label.replaceAll('"', '""')}",${b.count},${b.min},${b.q1},${b.median},${b.q3},${b.max},${b.outliers.length}`,
    ];
  } else if (viz.boxes?.length) {
    lines = [
      "label,count,min,q1,median,q3,max,outliers_count",
      ...viz.boxes.map(
        (b) =>
          `"${b.label.replaceAll('"', '""')}",${b.count},${b.min},${b.q1},${b.median},${b.q3},${b.max},${b.outliers.length}`
      ),
    ];
  } else if (viz.matrix?.columns.length) {
    lines = [
      ["kolom", ...viz.matrix.columns].map((c) => `"${c.replaceAll('"', '""')}"`).join(","),
      ...viz.matrix.columns.map((rowCol, idx) =>
        [
          `"${rowCol.replaceAll('"', '""')}"`,
          ...viz.matrix!.values[idx].map((v) => (v === null ? "" : String(v))),
        ].join(",")
      ),
    ];
  }

  if (!lines.length) return false;
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  triggerDownload(blob, `${sanitizeFilename(`${stem}_${viz.chart_type}`)}.csv`);
  return true;
}
