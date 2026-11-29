import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Router from "./router";
import { useUiStore } from "./lib/store/useUiStore";
import {
  ACTIVE_SESSION_ID,
  useDatasetStore,
} from "./lib/store/useDatasetStore";
import { localDb } from "./lib/local/db";
import { applyTheme, watchSystemTheme } from "./lib/store/theme";
import { previewAnalysis } from "./dev/preview";
import "./styles/index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 menit
      retry: 1,
    },
  },
});

/** Inisialisasi tema, mode ?preview, dan auto-restore sesi dataset aktif saat reload */
function AppInit() {
  const theme = useUiStore((s) => s.theme);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const restoreDatasetState = useDatasetStore((s) => s.restoreDatasetState);

  useEffect(() => {
    applyTheme(theme);
    if (theme === "system") {
      return watchSystemTheme(() => applyTheme("system"));
    }
  }, [theme]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("preview")) {
      setDataset(previewAnalysis);
      return;
    }
    if (useDatasetStore.getState().analysis) return;
    void (async () => {
      try {
        const snap = await localDb.projects.get(ACTIVE_SESSION_ID);
        if (!snap?.analysis || useDatasetStore.getState().analysis) return;
        const file =
          snap.csvText && snap.filename
            ? new File([snap.csvText], snap.filename, {
                type: "text/csv;charset=utf-8",
              })
            : null;
        restoreDatasetState({
          analysis: snap.analysis,
          sourceFile: file,
          cleanReport: snap.cleanReport ?? null,
          mlEvaluation: snap.mlEvaluation ?? null,
          analyzedAt: new Date(snap.updatedAt).toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
      } catch {
        // Abaikan bila IndexedDB tidak tersedia
      }
    })();
  }, [setDataset, restoreDatasetState]);

  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppInit />
      <Router />
    </QueryClientProvider>
  );
}
