import { create } from "zustand";
import { normalizeDatasetAnalysis } from "../normalize";
import { localDb } from "../local/db";
import type { DatasetAnalysis, CleanReport } from "../types";
import type { MlEvaluationResult } from "../types.extra";

export const ACTIVE_SESSION_ID = "__active_session__";

async function persistActiveSession(state: {
  analysis: DatasetAnalysis | null;
  sourceFile: File | null;
  cleanReport: CleanReport | null;
  mlEvaluation: MlEvaluationResult | null;
}) {
  try {
    if (!state.analysis) {
      await localDb.projects.delete(ACTIVE_SESSION_ID);
      return;
    }
    const csvText =
      state.sourceFile && state.sourceFile.size <= 4 * 1024 * 1024
        ? await state.sourceFile.text()
        : null;
    const now = new Date().toISOString();
    await localDb.projects.put({
      id: ACTIVE_SESSION_ID,
      name: "__active_session__",
      filename: state.analysis.filename,
      csvText,
      analysis: state.analysis,
      cleanReport: state.cleanReport,
      mlEvaluation: state.mlEvaluation,
      research: null,
      savedGapKeys: [],
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    // Abaikan kegagalan persistensi background (mis. private browsing)
  }
}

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

export const useDatasetStore = create<DatasetState>()((set, get) => ({
  analysis: null,
  sourceFile: null,
  cleanReport: null,
  mlEvaluation: null,
  analyzedAt: null,

  /** Simpan hasil analisis (ternormalisasi defensif) + file asli ke store global & auto-save sesi */
  setDataset: (analysis, file) => {
    const normalized = normalizeDatasetAnalysis(analysis);
    const nextFile = file ?? null;
    set({
      analysis: normalized,
      sourceFile: nextFile,
      cleanReport: null,
      mlEvaluation: null,
      analyzedAt: new Date().toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
    void persistActiveSession({
      analysis: normalized,
      sourceFile: nextFile,
      cleanReport: null,
      mlEvaluation: null,
    });
  },

  restoreDatasetState: (payload) => {
    const normalized = payload.analysis
      ? normalizeDatasetAnalysis(payload.analysis)
      : null;
    set({
      analysis: normalized,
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
    });
    void persistActiveSession({
      analysis: normalized,
      sourceFile: payload.sourceFile,
      cleanReport: payload.cleanReport,
      mlEvaluation: payload.mlEvaluation,
    });
  },

  setCleanReport: (report) => {
    set({ cleanReport: report });
    const s = get();
    void persistActiveSession({
      analysis: s.analysis,
      sourceFile: s.sourceFile,
      cleanReport: report,
      mlEvaluation: s.mlEvaluation,
    });
  },

  setMlEvaluation: (mlEvaluation) => {
    set({ mlEvaluation });
    const s = get();
    void persistActiveSession({
      analysis: s.analysis,
      sourceFile: s.sourceFile,
      cleanReport: s.cleanReport,
      mlEvaluation,
    });
  },

  clear: () => {
    set({
      analysis: null,
      sourceFile: null,
      cleanReport: null,
      mlEvaluation: null,
      analyzedAt: null,
    });
    void localDb.projects.delete(ACTIVE_SESSION_ID).catch(() => {});
  },
}));
