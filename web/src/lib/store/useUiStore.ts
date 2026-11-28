import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Theme, ToastItem } from "../types.extra";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface UiToastItem extends ToastItem {
  action?: ToastAction;
  durationMs?: number;
}

interface UiState {
  theme: Theme;
  sidebarCollapsed: boolean;
  commandPaletteOpen: boolean;
  savedGapKeys: string[];
  toasts: UiToastItem[];

  setTheme: (theme: Theme) => void;
  toggleSidebar: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  toggleSavedGap: (gapKey: string) => void;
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
      sidebarCollapsed: false,
      commandPaletteOpen: false,
      savedGapKeys: [],
      toasts: [],

      setTheme: (theme: Theme) => set({ theme }),
      toggleSidebar: () =>
        set((s: UiState) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setCommandPaletteOpen: (open: boolean) => set({ commandPaletteOpen: open }),
      toggleCommandPalette: () =>
        set((s: UiState) => ({ commandPaletteOpen: !s.commandPaletteOpen })),
      toggleSavedGap: (gapKey: string) =>
        set((s: UiState) => ({
          savedGapKeys: s.savedGapKeys.includes(gapKey)
            ? s.savedGapKeys.filter((k) => k !== gapKey)
            : [...s.savedGapKeys, gapKey],
        })),

      /** Tambah notifikasi toast — auto-dismiss & aksi opsional dikelola komponen Toast */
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
        set((s: UiState) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: "dora-ui",
      partialize: (s: UiState) => ({
        theme: s.theme,
        sidebarCollapsed: s.sidebarCollapsed,
        savedGapKeys: s.savedGapKeys,
      }),
    }
  )
);
