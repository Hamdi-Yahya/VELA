import { useState } from "react";
import { cleanDataset } from "../api/datasets";
import { analyzeDataset } from "../api/upload";
import { localDb } from "../local/db";
import { useDatasetStore } from "../store/useDatasetStore";
import { useUiStore } from "../store/useUiStore";
import type { CleanReport, DatasetAnalysis } from "../types";
import type { CleanStrategy } from "../types.extra";

/**
 * Hook pembersihan 1-klik: bersihkan dataset di backend, simpan versi ke IndexedDB,
 * perbarui dataset aktif, dan langsung analisis ulang otomatis.
 */
export function useQuickClean() {
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const setCleanReport = useDatasetStore((s) => s.setCleanReport);
  const addToast = useUiStore((s) => s.addToast);

  const [cleaningStrategy, setCleaningStrategy] = useState<CleanStrategy | null>(null);
  const [phase, setPhase] = useState<"idle" | "cleaning" | "analyzing">("idle");
  const [cleanError, setCleanError] = useState<string | null>(null);

  const runQuickClean = async (
    strategy: CleanStrategy,
    options?: { columns?: string[]; autoDownload?: boolean }
  ): Promise<CleanReport | null> => {
    if (!analysis || !sourceFile) return null;

    setCleanError(null);
    setCleaningStrategy(strategy);
    setPhase("cleaning");

    try {
      const { csv, report } = await cleanDataset(
        analysis.filename,
        sourceFile,
        strategy,
        options?.columns?.length ? options.columns : undefined
      );

      const cleanedName = analysis.filename.endsWith("_bersih.csv")
        ? analysis.filename
        : `${analysis.filename.replace(/\.csv$/i, "")}_bersih.csv`;
      const cleanedFile = new File([csv], cleanedName, { type: "text/csv" });

      await localDb.datasetVersions.put({
        id: crypto.randomUUID(),
        sourceName: analysis.filename,
        strategy,
        report,
        csvText: csv,
        createdAt: new Date().toISOString(),
      });

      if (options?.autoDownload) {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = cleanedName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      setPhase("analyzing");
      const updated = await analyzeDataset<DatasetAnalysis>(cleanedName, cleanedFile);
      setDataset(updated, cleanedFile);
      setCleanReport(report);

      const label =
        strategy === "drop_duplicates"
          ? "Duplikat dibersihkan & data selesai dianalisis ulang."
          : strategy === "impute"
            ? "Missing value diisi & data selesai dianalisis ulang."
            : "Baris kosong dihapus & data selesai dianalisis ulang.";
      addToast(label, "success");
      return report;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Pembersihan dataset gagal.";
      setCleanError(msg);
      addToast(msg, "error");
      return null;
    } finally {
      setCleaningStrategy(null);
      setPhase("idle");
    }
  };

  const downloadActiveCsv = () => {
    if (!sourceFile || !analysis) return;
    const url = URL.createObjectURL(sourceFile);
    const a = document.createElement("a");
    a.href = url;
    a.download = analysis.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return {
    runQuickClean,
    downloadActiveCsv,
    cleaningStrategy,
    isCleaning: cleaningStrategy !== null,
    phase,
    cleanError,
    setCleanError,
  };
}

