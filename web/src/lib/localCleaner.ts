import { parseDelimitedText, serializeToCsv } from "./tabularImport";
import type { CleanReport } from "./types";

export type AdvancedStrategy =
  | "impute"
  | "drop_rows"
  | "drop_cols"
  | "drop_duplicates";

export type ImputeMethod =
  | "median"
  | "mean"
  | "mode"
  | "ffill"
  | "bfill"
  | "constant";

export type ZeroMode = "off" | "selective" | "strict";

export interface AdvancedCleanConfig {
  strategy: AdvancedStrategy;
  columns: string[]; // kosong = seluruh kolom
  how: "any" | "all";
  colThreshold: number; // 0.05 .. 0.95 (proporsi missing untuk drop_cols)
  imputeMethod: ImputeMethod;
  constantValue: string;
  zeroMode: ZeroMode;
  zeroColumns: string[];
}

export interface ParsedCsvTable {
  columns: string[];
  rows: string[][];
  numericCols: Set<string>;
  zeroCounts: Record<string, number>;
}

const MISSING_TOKENS = new Set([
  "",
  "na",
  "n/a",
  "nan",
  "null",
  "none",
  "nil",
  "-",
  "?",
]);

function isMissingCell(
  raw: string | undefined,
  colName: string,
  numericCols: Set<string>,
  zeroMode: ZeroMode,
  zeroSet: Set<string>
): { missing: boolean; wasZero: boolean } {
  const trimmed = (raw ?? "").trim();
  if (MISSING_TOKENS.has(trimmed.toLowerCase())) {
    return { missing: true, wasZero: false };
  }
  if (zeroMode !== "off" && numericCols.has(colName)) {
    const shouldTreatZero =
      zeroMode === "strict" ||
      (zeroMode === "selective" && zeroSet.has(colName));
    if (shouldTreatZero) {
      const n = Number(trimmed);
      if (Number.isFinite(n) && n === 0) {
        return { missing: true, wasZero: true };
      }
    }
  }
  return { missing: false, wasZero: false };
}

/** Parse teks CSV menjadi struktur tabel siap dihitung dampak pembersihannya */
export function parseCsvForCleaning(csvText: string): ParsedCsvTable {
  const matrix = parseDelimitedText(csvText, ",");
  if (matrix.length === 0) {
    return {
      columns: [],
      rows: [],
      numericCols: new Set(),
      zeroCounts: {},
    };
  }
  const columns = matrix[0].map((c, idx) => c.trim() || `kolom_${idx + 1}`);
  const rows = matrix.slice(1).map((r) => columns.map((_, idx) => r[idx] ?? ""));

  const numericCols = new Set<string>();
  const zeroCounts: Record<string, number> = {};

  columns.forEach((col, cIdx) => {
    let validCount = 0;
    let numCount = 0;
    let zeros = 0;
    for (let r = 0; r < rows.length; r++) {
      const val = (rows[r][cIdx] ?? "").trim();
      if (MISSING_TOKENS.has(val.toLowerCase())) continue;
      validCount++;
      const parsed = Number(val);
      if (Number.isFinite(parsed)) {
        numCount++;
        if (parsed === 0) zeros++;
      }
    }
    if (validCount > 0 && numCount / validCount >= 0.85) {
      numericCols.add(col);
      zeroCounts[col] = zeros;
    }
  });

  return { columns, rows, numericCols, zeroCounts };
}

export interface AdvancedCleanResult {
  columnsAfter: string[];
  rowsAfterData: string[][];
  report: CleanReport;
  zerosConverted: number;
}

/** Hitung pratinjau maupun hasil eksekusi pembersihan lanjutan secara deterministik */
export function runAdvancedCleanOnTable(
  table: ParsedCsvTable,
  config: AdvancedCleanConfig
): AdvancedCleanResult {
  const { columns, rows, numericCols } = table;
  const rowsBefore = rows.length;
  const scopedSet =
    config.columns.length > 0
      ? new Set(config.columns)
      : new Set(columns);
  const zeroSet = new Set(config.zeroColumns);

  let zerosConverted = 0;
  let missingBefore = 0;

  // Salin matriks & normalisasi token kosong / nilai 0 yang dipilih
  const workingRows: string[][] = rows.map((r) =>
    columns.map((col, cIdx) => {
      const check = isMissingCell(
        r[cIdx],
        col,
        numericCols,
        config.zeroMode,
        zeroSet
      );
      if (check.missing) {
        missingBefore++;
        if (check.wasZero) zerosConverted++;
        return "";
      }
      return r[cIdx] ?? "";
    })
  );

  let nextCols = [...columns];
  let nextRows = workingRows;
  let cellsImputed = 0;
  const imputedColumns: string[] = [];
  const droppedColumns: string[] = [];
  const warnings: string[] = [];

  if (zerosConverted > 0) {
    warnings.push(
      `${zerosConverted.toLocaleString("id-ID")} sel bernilai 0 pada kolom terpilih diperlakukan sebagai nilai kosong.`
    );
  }

  if (config.strategy === "drop_rows") {
    const checkIndices = columns
      .map((c, idx) => (scopedSet.has(c) ? idx : -1))
      .filter((idx) => idx >= 0);

    nextRows = workingRows.filter((r) => {
      if (checkIndices.length === 0) return true;
      if (config.how === "all") {
        const allMissing = checkIndices.every((idx) => r[idx] === "");
        return !allMissing;
      }
      const anyMissing = checkIndices.some((idx) => r[idx] === "");
      return !anyMissing;
    });
  } else if (config.strategy === "drop_cols") {
    const keepIndices: number[] = [];
    columns.forEach((col, cIdx) => {
      if (!scopedSet.has(col) || rowsBefore === 0) {
        keepIndices.push(cIdx);
        return;
      }
      let miss = 0;
      for (let r = 0; r < rowsBefore; r++) {
        if (workingRows[r][cIdx] === "") miss++;
      }
      const ratio = miss / rowsBefore;
      if (ratio > config.colThreshold) {
        droppedColumns.push(col);
      } else {
        keepIndices.push(cIdx);
      }
    });

    if (keepIndices.length === 0 && columns.length > 0) {
      keepIndices.push(0);
      droppedColumns.shift();
      warnings.push(
        "Minimal 1 kolom dipertahankan agar tabel tidak menjadi kosong sepenuhnya."
      );
    }

    nextCols = keepIndices.map((i) => columns[i]);
    nextRows = workingRows.map((r) => keepIndices.map((i) => r[i]));
  } else if (config.strategy === "drop_duplicates") {
    const checkIndices = columns
      .map((c, idx) => (scopedSet.has(c) ? idx : -1))
      .filter((idx) => idx >= 0);
    const seen = new Set<string>();
    nextRows = [];
    for (const r of workingRows) {
      const sig = checkIndices.map((idx) => r[idx]).join("\u0001");
      if (!seen.has(sig)) {
        seen.add(sig);
        nextRows.push(r);
      }
    }
  } else if (config.strategy === "impute") {
    nextRows = workingRows.map((r) => [...r]);

    columns.forEach((col, cIdx) => {
      if (!scopedSet.has(col)) return;
      const missingRowIndices: number[] = [];
      for (let r = 0; r < nextRows.length; r++) {
        if (nextRows[r][cIdx] === "") missingRowIndices.push(r);
      }
      if (missingRowIndices.length === 0) return;

      const isNum = numericCols.has(col);
      let colImputed = 0;

      if (config.imputeMethod === "ffill") {
        let lastVal = "";
        for (let r = 0; r < nextRows.length; r++) {
          if (nextRows[r][cIdx] !== "") {
            lastVal = nextRows[r][cIdx];
          } else if (lastVal !== "") {
            nextRows[r][cIdx] = lastVal;
            colImputed++;
          }
        }
      } else if (config.imputeMethod === "bfill") {
        let nextVal = "";
        for (let r = nextRows.length - 1; r >= 0; r--) {
          if (nextRows[r][cIdx] !== "") {
            nextVal = nextRows[r][cIdx];
          } else if (nextVal !== "") {
            nextRows[r][cIdx] = nextVal;
            colImputed++;
          }
        }
      } else if (config.imputeMethod === "constant") {
        const fill = config.constantValue !== "" ? config.constantValue : "0";
        for (const rIdx of missingRowIndices) {
          nextRows[rIdx][cIdx] = fill;
          colImputed++;
        }
      } else {
        // mean, median, atau mode
        let replacement = "";
        if (
          isNum &&
          (config.imputeMethod === "mean" || config.imputeMethod === "median")
        ) {
          const nums: number[] = [];
          for (let r = 0; r < nextRows.length; r++) {
            const v = nextRows[r][cIdx];
            if (v !== "") {
              const n = Number(v);
              if (Number.isFinite(n)) nums.push(n);
            }
          }
          if (nums.length > 0) {
            if (config.imputeMethod === "mean") {
              const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
              replacement = Number.isInteger(mean)
                ? String(mean)
                : mean.toFixed(4).replace(/\.?0+$/, "");
            } else {
              nums.sort((a, b) => a - b);
              const mid = Math.floor(nums.length / 2);
              const med =
                nums.length % 2 === 0
                  ? (nums[mid - 1] + nums[mid]) / 2
                  : nums[mid];
              replacement = Number.isInteger(med)
                ? String(med)
                : med.toFixed(4).replace(/\.?0+$/, "");
            }
          }
        }

        // Fallback ke modus untuk kolom kategori atau jika mean/median tidak tersedia
        if (replacement === "") {
          const counts = new Map<string, number>();
          for (let r = 0; r < nextRows.length; r++) {
            const v = nextRows[r][cIdx];
            if (v !== "") counts.set(v, (counts.get(v) ?? 0) + 1);
          }
          let topVal = "";
          let topFreq = 0;
          for (const [val, freq] of counts.entries()) {
            if (freq > topFreq) {
              topFreq = freq;
              topVal = val;
            }
          }
          replacement = topVal;
        }

        if (replacement !== "") {
          for (const rIdx of missingRowIndices) {
            nextRows[rIdx][cIdx] = replacement;
            colImputed++;
          }
        }
      }

      if (colImputed > 0) {
        cellsImputed += colImputed;
        imputedColumns.push(col);
      }
    });
  }

  let missingAfter = 0;
  for (let r = 0; r < nextRows.length; r++) {
    for (let c = 0; c < nextCols.length; c++) {
      if (nextRows[r][c] === "") missingAfter++;
    }
  }

  const rowsAfter = nextRows.length;
  const rowsDropped = Math.max(0, rowsBefore - rowsAfter);
  const percentDropped =
    rowsBefore > 0 ? (rowsDropped / rowsBefore) * 100 : 0;

  const strategyTag =
    config.strategy === "impute"
      ? `impute_${config.imputeMethod}`
      : config.strategy;

  const report: CleanReport = {
    strategy: strategyTag,
    rows_before: rowsBefore,
    rows_after: rowsAfter,
    rows_dropped: rowsDropped,
    percent_dropped: percentDropped,
    columns_after: nextCols.length,
    missing_before: missingBefore,
    missing_after: missingAfter,
    imputed_columns: imputedColumns,
    cells_imputed: cellsImputed,
    dropped_empty_columns: droppedColumns,
    warnings,
  };

  return {
    columnsAfter: nextCols,
    rowsAfterData: nextRows,
    report,
    zerosConverted,
  };
}

export function buildCleanedCsvFile(
  sourceFilename: string,
  result: AdvancedCleanResult
): { csvText: string; file: File } {
  const csvText = serializeToCsv(result.columnsAfter, result.rowsAfterData);
  const cleanBase = sourceFilename
    .replace(/\.[^.]+$/, "")
    .replace(/_bersih$/i, "");
  const file = new File([csvText], `${cleanBase}_bersih.csv`, {
    type: "text/csv;charset=utf-8",
  });
  return { csvText, file };
}
