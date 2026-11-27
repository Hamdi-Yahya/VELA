import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Router from "./router";
import { useUiStore } from "./lib/store/useUiStore";
import { useDatasetStore } from "./lib/store/useDatasetStore";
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

/** Inisialisasi tema & mode ?preview saat app mount */
function AppInit() {
  const theme = useUiStore((s) => s.theme);
  const setDataset = useDatasetStore((s) => s.setDataset);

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
    }
  }, [setDataset]);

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
