import { create } from "zustand";
import { normalizeDatasetAnalysis } from "../normalize";
import type { DatasetAnalysis, CleanReport } from "../types";
import type { MlEvaluationResult } from "../types.extra";

interface DatasetState {
  analysis: DatasetAnalysis | null;
  sourceFile: File | null;
  cleanReport: CleanReport | null;
  mlEvaluation: MlEvaluationResult | null;
  analyzedAt: string | null;

  setDataset: (analysis: DatasetAnalysis, file?: File) => void;
  restoreDatasetState: (payload: {
    analysis: DatasetAnalysis | null;
    sourceFile: File | null;
    cleanReport: CleanReport | null;
    mlEvaluation: MlEvaluationResult | null;
    analyzedAt?: string | null;
  }) => void;
  setCleanReport: (report: CleanReport) => void;
  setMlEvaluation: (result: MlEvaluationResult | null) => void;
  clear: () => void;
}

export const useDatasetStore = create<DatasetState>()((set) => ({
  analysis: null,
  sourceFile: null,
  cleanReport: null,
  mlEvaluation: null,
  analyzedAt: null,

  /** Simpan hasil analisis (ternormalisasi defensif) + file asli ke store global */
  setDataset: (analysis, file) =>
    set({
      analysis: normalizeDatasetAnalysis(analysis),
      sourceFile: file ?? null,
      cleanReport: null,
      mlEvaluation: null,
      analyzedAt: new Date().toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    }),

  restoreDatasetState: (payload) =>
    set({
      analysis: payload.analysis
        ? normalizeDatasetAnalysis(payload.analysis)
        : null,
      sourceFile: payload.sourceFile,
      cleanReport: payload.cleanReport,
      mlEvaluation: payload.mlEvaluation,
      analyzedAt:
        payload.analyzedAt ??
        new Date().toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
    }),

  setCleanReport: (report) => set({ cleanReport: report }),
  setMlEvaluation: (mlEvaluation) => set({ mlEvaluation }),
  clear: () =>
    set({
      analysis: null,
      sourceFile: null,
      cleanReport: null,
      mlEvaluation: null,
      analyzedAt: null,
    }),
}));
