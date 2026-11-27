import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Theme, ToastItem } from "../types.extra";

interface UiState {
  theme: Theme;
  sidebarCollapsed: boolean;
  toasts: ToastItem[];

  setTheme: (theme: Theme) => void;
  toggleSidebar: () => void;
  addToast: (msg: string, kind?: ToastItem["kind"]) => void;
  removeToast: (id: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: "system" as Theme,
      sidebarCollapsed: false,
      toasts: [],

      setTheme: (theme: Theme) => set({ theme }),
      toggleSidebar: () =>
        set((s: UiState) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

      /** Tambah notifikasi toast — auto-dismiss dikelola komponen Toast */
      addToast: (msg: string, kind: ToastItem["kind"] = "info") =>
        set((s: UiState) => ({
          toasts: [
            ...s.toasts,
            { id: crypto.randomUUID(), message: msg, kind },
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
      }),
    }
  )
);
