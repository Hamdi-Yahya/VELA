/**
 * Smart Client-Side Tabular Importer untuk VELA Web
 * Mendukung teks, JSON, Excel, serta konversi server untuk format biner tabular.
 * Mengonversi format non-CSV atau CSV ber-delimiter khusus (mis. ';' dari Excel Indonesia)
 * menjadi objek File CSV UTF-8 standar sehingga 100% kompatibel dengan seluruh endpoint backend.
 */

export type DelimiterOption = "auto" | "," | ";" | "\t" | "|";
export type EncodingOption = "utf-8" | "windows-1252" | "iso-8859-1";

export interface TabularPreview {
  sourceFormat: "csv" | "tsv" | "excel" | "json";
  sheets: string[];
  selectedSheet: string;
  detectedDelimiter: "," | ";" | "\t" | "|";
  columns: string[];
  previewRows: Record<string, string>[];
  totalRows: number;
  needsConversion: boolean;
}

export const SUPPORTED_TABULAR_ACCEPT =
  ".csv,.tsv,.txt,.xlsx,.xls,.xlsm,.xlsb,.ods,.json,.jsonl,.parquet,.feather,.arff,.dta,.sav,.zsav,.sas7bdat,.h5,.hdf5";

export const SERVER_CONVERTED_SUFFIXES = new Set([
  "parquet", "feather", "arff", "dta", "sav", "zsav", "sas7bdat", "h5", "hdf5",
]);
export const CLIENT_TABULAR_PARSE_LIMIT_BYTES = 10 * 1024 * 1024;

/** Deteksi otomatis pemisah kolom dari baris pertama teks CSV/TSV */
export function detectDelimiter(sampleText: string): "," | ";" | "\t" | "|" {
  const firstLine =
    sampleText
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0) ?? "";
  const candidates: Array<"," | ";" | "\t" | "|"> = [",", ";", "\t", "|"];
  let best: "," | ";" | "\t" | "|" = ",";
  let bestCount = -1;

  for (const delim of candidates) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && ch === delim) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return bestCount > 0 ? best : ",";
}

/** Parser CSV/TSV RFC-4180 yang mendukung kutip ganda & baris baru di dalam sel */
export function parseDelimitedText(
  text: string,
  delimiter: "," | ";" | "\t" | "|",
  maxRows?: number
): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((c) => c !== "") || rows.length > 0) {
        rows.push(row);
        if (maxRows && rows.length >= maxRows) return rows;
      }
      row = [];
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c !== "")) {
      rows.push(row);
    }
  }

  return rows;
}

export function escapeCsvField(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = typeof val === "object" ? JSON.stringify(val) : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function serializeToCsv(
  columns: string[],
  rows: Array<Record<string, unknown> | unknown[]>
): string {
  const lines: string[] = [columns.map(escapeCsvField).join(",")];
  for (const r of rows) {
    if (Array.isArray(r)) {
      lines.push(columns.map((_, idx) => escapeCsvField(r[idx])).join(","));
    } else {
      lines.push(columns.map((col) => escapeCsvField(r[col])).join(","));
    }
  }
  return lines.join("\r\n");
}

function normalizeHeaderNames(rawHeaders: unknown[], fallbackCount: number): string[] {
  const count = Math.max(rawHeaders.length, fallbackCount);
  const seen = new Map<string, number>();
  const cols: string[] = [];

  for (let i = 0; i < count; i++) {
    const raw = String(rawHeaders[i] ?? "").trim() || `kolom_${i + 1}`;
    const prev = seen.get(raw) ?? 0;
    seen.set(raw, prev + 1);
    cols.push(prev === 0 ? raw : `${raw}_${prev + 1}`);
  }
  return cols;
}

function flattenJsonRecord(obj: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined) {
      out[k] = "";
    } else if (typeof v === "object") {
      out[k] = JSON.stringify(v);
    } else {
      out[k] = String(v);
    }
  }
  return out;
}

function parseJsonText(text: string): {
  columns: string[];
  rows: Record<string, string>[];
} {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("File JSON kosong.");

  let records: Record<string, unknown>[] = [];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        records = parsed.filter(
          (item): item is Record<string, unknown> =>
            !!item && typeof item === "object" && !Array.isArray(item)
        );
      } else if (parsed && typeof parsed === "object") {
        const container = parsed as Record<string, unknown>;
        const arrKey = ["data", "records", "rows", "items", "results"].find(
          (k) => Array.isArray(container[k])
        );
        if (arrKey) {
          records = (container[arrKey] as unknown[]).filter(
            (item): item is Record<string, unknown> =>
              !!item && typeof item === "object" && !Array.isArray(item)
          );
        } else {
          records = [container];
        }
      }
    } catch {
      // Coba sebagai JSON Lines (.jsonl)
      records = trimmed
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .map((line) => JSON.parse(line) as Record<string, unknown>);
    }
  } else {
    records = trimmed
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
  }

  if (records.length === 0) {
    throw new Error(
      "Tidak ditemukan daftar objek tabel di dalam file JSON ini."
    );
  }

  const colSet = new Set<string>();
  const flatRows = records.map((rec) => {
    const flat = flattenJsonRecord(rec);
    Object.keys(flat).forEach((k) => colSet.add(k));
    return flat;
  });

  const columns = Array.from(colSet);
  return { columns, rows: flatRows };
}

/** Inspeksi file untuk menampilkan pratinjau kolom, 6 baris awal, sheet Excel, atau delimiter */
export async function inspectTabularFile(
  file: File,
  options?: {
    delimiter?: DelimiterOption;
    encoding?: EncodingOption;
    sheet?: string;
  }
): Promise<TabularPreview> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const encoding = options?.encoding ?? "utf-8";

  if (["xlsx", "xls", "xlsm", "xlsb", "ods"].includes(ext)) {
    const XLSX = await import("xlsx");
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheets = wb.SheetNames;
    if (!sheets.length) {
      throw new Error("Workbook Excel tidak memiliki sheet yang dapat dibaca.");
    }
    const selectedSheet =
      options?.sheet && sheets.includes(options.sheet)
        ? options.sheet
        : sheets[0];
    const ws = wb.Sheets[selectedSheet];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      raw: false,
    });
    if (matrix.length === 0) {
      throw new Error(`Sheet "${selectedSheet}" kosong.`);
    }
    const maxCols = matrix
      .slice(0, 20)
      .reduce((m, r) => Math.max(m, r.length), 0);
    const columns = normalizeHeaderNames(matrix[0] ?? [], maxCols);
    const dataRows = matrix.slice(1);
    const previewRows = dataRows.slice(0, 6).map((r) => {
      const obj: Record<string, string> = {};
      columns.forEach((col, i) => {
        obj[col] = r[i] === null || r[i] === undefined ? "" : String(r[i]);
      });
      return obj;
    });

    return {
      sourceFormat: "excel",
      sheets,
      selectedSheet,
      detectedDelimiter: ",",
      columns,
      previewRows,
      totalRows: dataRows.length,
      needsConversion: true,
    };
  }

  const buf = await file.arrayBuffer();
  const decoder = new TextDecoder(encoding, { fatal: false });
  const text = decoder.decode(buf);

  if (ext === "json" || ext === "jsonl") {
    const { columns, rows } = parseJsonText(text);
    return {
      sourceFormat: "json",
      sheets: [],
      selectedSheet: "",
      detectedDelimiter: ",",
      columns,
      previewRows: rows.slice(0, 6),
      totalRows: rows.length,
      needsConversion: true,
    };
  }

  const autoDelim =
    ext === "tsv" ? "\t" : detectDelimiter(text.slice(0, 8192));
  const usedDelim =
    !options?.delimiter || options.delimiter === "auto"
      ? autoDelim
      : options.delimiter;

  const allMatrix = parseDelimitedText(text, usedDelim);
  if (allMatrix.length === 0) {
    throw new Error("File tidak memiliki baris tabel yang terbaca.");
  }

  const maxCols = allMatrix
    .slice(0, 20)
    .reduce((m, r) => Math.max(m, r.length), 0);
  const columns = normalizeHeaderNames(allMatrix[0] ?? [], maxCols);
  const dataRows = allMatrix.slice(1);
  const previewRows = dataRows.slice(0, 6).map((r) => {
    const obj: Record<string, string> = {};
    columns.forEach((col, i) => {
      obj[col] = r[i] ?? "";
    });
    return obj;
  });

  const needsConversion =
    ext !== "csv" || usedDelim !== "," || encoding !== "utf-8";

  return {
    sourceFormat: ext === "tsv" ? "tsv" : "csv",
    sheets: [],
    selectedSheet: "",
    detectedDelimiter: usedDelim,
    columns,
    previewRows,
    totalRows: dataRows.length,
    needsConversion,
  };
}

/** Menghasilkan File CSV UTF-8 bersih siap dikirim ke endpoint /api/datasets/analyze */
export async function convertToStandardCsvFile(
  file: File,
  options?: {
    delimiter?: DelimiterOption;
    encoding?: EncodingOption;
    sheet?: string;
  }
): Promise<File> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const baseName = file.name.replace(/\.[^.]+$/, "");
  const encoding = options?.encoding ?? "utf-8";

  if (file.size > CLIENT_TABULAR_PARSE_LIMIT_BYTES || SERVER_CONVERTED_SUFFIXES.has(ext)) {
    const { convertDatasetToCsv } = await import("./api/upload");
    return convertDatasetToCsv(file, baseName);
  }

  if (["xlsx", "xls", "xlsm", "xlsb", "ods"].includes(ext)) {
    const XLSX = await import("xlsx");
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const targetSheet =
      options?.sheet && wb.SheetNames.includes(options.sheet)
        ? options.sheet
        : wb.SheetNames[0];
    const ws = wb.Sheets[targetSheet];
    const csvText = XLSX.utils.sheet_to_csv(ws);
    const suffix =
      wb.SheetNames.length > 1
        ? `_${targetSheet.replace(/[^a-zA-Z0-9_-]+/g, "_")}`
        : "";
    return new File([csvText], `${baseName}${suffix}.csv`, {
      type: "text/csv;charset=utf-8",
    });
  }

  const buf = await file.arrayBuffer();
  const text = new TextDecoder(encoding, { fatal: false }).decode(buf);

  if (ext === "json" || ext === "jsonl") {
    const { columns, rows } = parseJsonText(text);
    const csvText = serializeToCsv(columns, rows);
    return new File([csvText], `${baseName}.csv`, {
      type: "text/csv;charset=utf-8",
    });
  }

  const autoDelim =
    ext === "tsv" ? "\t" : detectDelimiter(text.slice(0, 8192));
  const usedDelim =
    !options?.delimiter || options.delimiter === "auto"
      ? autoDelim
      : options.delimiter;

  // Jika sudah CSV koma UTF-8 murni, kirim file asli tanpa overhead
  if (ext === "csv" && usedDelim === "," && encoding === "utf-8") {
    return file;
  }

  const matrix = parseDelimitedText(text, usedDelim);
  const maxCols = matrix
    .slice(0, 20)
    .reduce((m, r) => Math.max(m, r.length), 0);
  const columns = normalizeHeaderNames(matrix[0] ?? [], maxCols);
  const csvText = serializeToCsv(columns, matrix.slice(1));
  return new File([csvText], `${baseName}.csv`, {
    type: "text/csv;charset=utf-8",
  });
}
