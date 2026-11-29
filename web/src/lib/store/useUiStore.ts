import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ResearchPaper } from "../types";
import type { Theme, ToastItem } from "../types.extra";
import {
  DEFAULT_TTS_RATE_LEVEL,
  type UiScalePreset,
} from "../accessibilityTts";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface UiToastItem extends ToastItem {
  action?: ToastAction;
  durationMs?: number;
}

export interface SavedPaperEntry {
  key: string;
  paper: ResearchPaper;
  sintaRank?: string | null;
  savedAt: string;
}

export type AiEngineMode = "auto" | "backend_rag" | "local" | "gemini" | "ollama";

interface UiState {
  theme: Theme;
  uiScale: UiScalePreset;
  ttsHoverEnabled: boolean;
  ttsVoiceUri: string;
  ttsRateLevel: number;
  sidebarCollapsed: boolean;
  commandPaletteOpen: boolean;
  projectModalOpen: boolean;
  copilotOpen: boolean;
  tourOpen: boolean;
  tourSeen: boolean;
  savedGapKeys: string[];
  savedPapers: SavedPaperEntry[];
  aiMode: AiEngineMode;
  geminiModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  toasts: UiToastItem[];

  setTheme: (theme: Theme) => void;
  setUiScale: (scale: UiScalePreset) => void;
  setTtsConfig: (cfg: {
    ttsHoverEnabled?: boolean;
    ttsVoiceUri?: string;
    ttsRateLevel?: number;
  }) => void;
  toggleSidebar: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  setProjectModalOpen: (open: boolean) => void;
  setCopilotOpen: (open: boolean) => void;
  toggleCopilot: () => void;
  startTour: () => void;
  closeTour: () => void;
  setSavedGapKeys: (keys: string[]) => void;
  setSavedPapers: (entries: SavedPaperEntry[]) => void;
  toggleSavedGap: (gapKey: string) => void;
  toggleSavedPaper: (entry: {
    key: string;
    paper: ResearchPaper;
    sintaRank?: string | null;
  }) => void;
  removeSavedPaper: (key: string) => void;
  clearSavedPapers: () => void;
  setAiConfig: (cfg: {
    aiMode?: AiEngineMode;
    geminiModel?: string;
    ollamaUrl?: string;
    ollamaModel?: string;
  }) => void;
  addToast: (
    msg: string,
    kind?: ToastItem["kind"],
    options?: { action?: ToastAction; durationMs?: number }
  ) => void;
  removeToast: (id: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: "system" as Theme,
      uiScale: "auto" as UiScalePreset,
      ttsHoverEnabled: false,
      ttsVoiceUri: "",
      ttsRateLevel: DEFAULT_TTS_RATE_LEVEL,
      sidebarCollapsed: false,
      commandPaletteOpen: false,
      projectModalOpen: false,
      copilotOpen: false,
      tourOpen: false,
      tourSeen: false,
      savedGapKeys: [],
      savedPapers: [],
      aiMode: "auto",
      geminiModel: "gemini-2.5-flash",
      ollamaUrl: "http://127.0.0.1:11434",
      ollamaModel: "",
      toasts: [],

      setTheme: (theme: Theme) => set({ theme }),
      setUiScale: (uiScale: UiScalePreset) => set({ uiScale }),
      setTtsConfig: (cfg) =>
        set((s: UiState) => ({
          ttsHoverEnabled: cfg.ttsHoverEnabled ?? s.ttsHoverEnabled,
          ttsVoiceUri: cfg.ttsVoiceUri ?? s.ttsVoiceUri,
          ttsRateLevel: cfg.ttsRateLevel ?? s.ttsRateLevel,
        })),
      toggleSidebar: () =>
        set((s: UiState) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setCommandPaletteOpen: (open: boolean) =>
        set({ commandPaletteOpen: open }),
      toggleCommandPalette: () =>
        set((s: UiState) => ({ commandPaletteOpen: !s.commandPaletteOpen })),
      setProjectModalOpen: (open: boolean) => set({ projectModalOpen: open }),
      setCopilotOpen: (open: boolean) => set({ copilotOpen: open }),
      toggleCopilot: () =>
        set((s: UiState) => ({ copilotOpen: !s.copilotOpen })),
      startTour: () => set({ tourOpen: true, tourSeen: true }),
      closeTour: () => set({ tourOpen: false, tourSeen: true }),
      setSavedGapKeys: (keys: string[]) => set({ savedGapKeys: keys }),
      setSavedPapers: (entries: SavedPaperEntry[]) =>
        set({ savedPapers: entries }),
      toggleSavedGap: (gapKey: string) =>
        set((s: UiState) => ({
          savedGapKeys: s.savedGapKeys.includes(gapKey)
            ? s.savedGapKeys.filter((k) => k !== gapKey)
            : [...s.savedGapKeys, gapKey],
        })),

      toggleSavedPaper: ({ key, paper, sintaRank }) =>
        set((s: UiState) => {
          const exists = s.savedPapers.some((p) => p.key === key);
          if (exists) {
            return {
              savedPapers: s.savedPapers.filter((p) => p.key !== key),
            };
          }
          return {
            savedPapers: [
              {
                key,
                paper,
                sintaRank: sintaRank ?? null,
                savedAt: new Date().toISOString(),
              },
              ...s.savedPapers,
            ],
          };
        }),

      removeSavedPaper: (key: string) =>
        set((s: UiState) => ({
          savedPapers: s.savedPapers.filter((p) => p.key !== key),
        })),

      clearSavedPapers: () => set({ savedPapers: [] }),

      setAiConfig: (cfg) =>
        set((s: UiState) => ({
          aiMode: cfg.aiMode ?? s.aiMode,
          geminiModel: cfg.geminiModel ?? s.geminiModel,
          ollamaUrl: cfg.ollamaUrl ?? s.ollamaUrl,
          ollamaModel: cfg.ollamaModel ?? s.ollamaModel,
        })),

      addToast: (
        msg: string,
        kind: ToastItem["kind"] = "info",
        options?: { action?: ToastAction; durationMs?: number }
      ) =>
        set((s: UiState) => ({
          toasts: [
            ...s.toasts.slice(-4),
            {
              id: crypto.randomUUID(),
              message: msg,
              kind,
              action: options?.action,
              durationMs: options?.durationMs ?? 4500,
            },
          ],
        })),

      removeToast: (id: string) =>
        set((s: UiState) => ({
          toasts: s.toasts.filter((t) => t.id !== id),
        })),
    }),
    {
      name: "dora-ui",
      partialize: (s: UiState) => ({
        theme: s.theme,
        uiScale: s.uiScale,
        ttsHoverEnabled: s.ttsHoverEnabled,
        ttsVoiceUri: s.ttsVoiceUri,
        ttsRateLevel: s.ttsRateLevel,
        sidebarCollapsed: s.sidebarCollapsed,
        tourSeen: s.tourSeen,
        savedGapKeys: s.savedGapKeys,
        savedPapers: s.savedPapers,
        aiMode: s.aiMode,
        geminiModel: s.geminiModel,
        ollamaUrl: s.ollamaUrl,
        ollamaModel: s.ollamaModel,
      }),
    }
  )
);
