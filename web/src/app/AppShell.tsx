import { useCallback, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header, { type ApiStatus } from "./Header";
import { ToastContainer } from "../components/ui/Toast";
import CommandPalette from "../components/ui/CommandPalette";
import { checkHealth } from "../lib/api/client";
import { RefreshCw, AlertCircle } from "lucide-react";

/** Shell utama sesuai design.md §6.1–§6.2 & §11.1 */
export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");

  const probe = useCallback(() => {
    setApiStatus("checking");
    checkHealth()
      .then(() => setApiStatus("ok"))
      .catch(() => setApiStatus("down"));
  }, []);

  useEffect(() => {
    probe();
  }, [probe]);

  // Retry otomatis lembut sekali setelah 10 detik bila server baru bangun (design.md §11.1)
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
    <div className="flex min-h-screen bg-bg text-fg">
      <a href="#main-content" className="skip-link">
        Lewati ke konten
      </a>

      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex flex-col flex-1 min-w-0">
        <Header
          onOpenMobileMenu={() => setMobileOpen(true)}
          apiStatus={apiStatus}
          onCheckApi={probe}
        />

        {apiStatus === "down" && (
          <div className="border-b border-line bg-subtle px-4 sm:px-6 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-fg-2 print:hidden">
            <span className="inline-flex items-center gap-2">
              <AlertCircle size={14} strokeWidth={1.5} className="text-muted shrink-0" aria-hidden />
              <span>
                Server sedang bangun (paket gratis Render bisa butuh ±30 detik) atau backend FastAPI belum aktif di port 8000. Editor Analisis lokal dan mode pratinjau tetap bisa dipakai.
              </span>
            </span>
            <button
              type="button"
              onClick={probe}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-line bg-surface text-fg hover:border-line-strong transition-colors duration-[120ms] ease-out cursor-pointer"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <RefreshCw size={12} strokeWidth={1.5} />
              Periksa ulang
            </button>
          </div>
        )}

        <main
          id="main-content"
          className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 print:max-w-none print:px-0 print:py-0"
          tabIndex={-1}
        >
          <Outlet />
        </main>
      </div>

      <CommandPalette onCheckApi={probe} />
      <ToastContainer />
    </div>
  );
}
