import { useCallback, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header, { type ApiStatus } from "./Header";
import { ToastContainer } from "../components/ui/Toast";
import CommandPalette from "../components/ui/CommandPalette";
import ProjectManagerDialog from "../components/ui/ProjectManagerDialog";
import CopilotDrawer from "../components/ui/CopilotDrawer";
import AccessibilityRuntime from "../components/ui/AccessibilityRuntime";
import Tour from "./Tour";
import { checkHealth } from "../lib/api/client";
import { useDatasetStore } from "../lib/store/useDatasetStore";
import { previewAnalysis } from "../dev/preview";
import { RefreshCw, AlertCircle } from "lucide-react";

/** Shell utama VELA — adaptif antara halaman baca (1280px) dan Workspace Studio lebar (1600px) */
export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");
  const location = useLocation();
  const setDataset = useDatasetStore((s) => s.setDataset);

  useEffect(() => {
    document.title = "VELA — Visual Exploration & Literature Assistant";
  }, []);

  // Aktifkan data pratinjau secara otomatis saat masuk dari tautan ?preview (SPA navigation)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("preview") && !useDatasetStore.getState().analysis) {
      setDataset(previewAnalysis);
    }
  }, [location.search, setDataset]);

  const isStudioWide =
    location.pathname.startsWith("/editor") ||
    location.pathname.startsWith("/node-editor") ||
    location.pathname.startsWith("/dataset");

  const probe = useCallback(() => {
    setApiStatus("checking");
    checkHealth()
      .then(() => setApiStatus("ok"))
      .catch(() => setApiStatus("down"));
  }, []);

  useEffect(() => {
    probe();
  }, [probe]);

  useEffect(() => {
    if (apiStatus !== "down") return;
    const t = setTimeout(() => {
      checkHealth()
        .then(() => setApiStatus("ok"))
        .catch(() => {
          // Tetap tampilkan banner sampai user klik Periksa ulang
        });
    }, 10_000);
    return () => clearTimeout(t);
  }, [apiStatus]);

  return (
    <div className="flex min-h-[100dvh] bg-[var(--shell-bg)] text-fg print:bg-white">
      <a href="#main-content" className="skip-link">
        Lewati ke konten
      </a>

      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex flex-col flex-1 min-w-0 lg:py-3 lg:pr-3 print:p-0">
        <div className="flex flex-col flex-1 min-w-0 bg-[var(--canvas)] lg:rounded-[26px] border border-transparent dark:border-[rgba(255,252,247,0.08)] overflow-x-clip print:bg-white print:rounded-none print:border-0">
          <Header
            onOpenMobileMenu={() => setMobileOpen(true)}
            apiStatus={apiStatus}
            onCheckApi={probe}
          />

          {apiStatus === "down" && (
            <div className="mx-4 sm:mx-6 lg:mx-9 mt-2 rounded-xl border border-warning/30 bg-warning-bg/75 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-fg-2 print:hidden">
              <span className="inline-flex items-center gap-2">
                <AlertCircle
                  size={14}
                  strokeWidth={1.7}
                  className="text-warning shrink-0"
                  aria-hidden
                />
                <span>
                  Backend API belum aktif di port 8000 (atau server sedang bangun).{" "}
                  <strong className="text-fg font-semibold">
                    Data contoh pratinjau &amp; Editor Analisis lokal
                  </strong>{" "}
                  tetap dapat langsung digunakan.
                </span>
              </span>
              <button
                type="button"
                onClick={probe}
                className="vela-pressable inline-flex items-center gap-1.5 px-2.5 py-1 border border-line bg-surface text-fg font-medium hover:border-fg/35 cursor-pointer"
                style={{ borderRadius: "var(--radius-xs)" }}
              >
                <RefreshCw size={12} strokeWidth={1.6} />
                Periksa ulang
              </button>
            </div>
          )}

          <main
            id="main-content"
            className={[
              "flex-1 w-full mx-auto px-4 sm:px-6 lg:px-9 pt-3 pb-8 sm:pb-10 print:max-w-none print:px-0 print:py-0",
              isStudioWide ? "max-w-[1600px]" : "max-w-[1280px]",
            ].join(" ")}
            tabIndex={-1}
          >
            <Outlet />
          </main>
        </div>
      </div>

      <CommandPalette onCheckApi={probe} />
      <ProjectManagerDialog />
      <CopilotDrawer />
      <AccessibilityRuntime />
      <Tour />
      <ToastContainer />
    </div>
  );
}
