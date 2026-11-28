import { useCallback, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header, { type ApiStatus } from "./Header";
import { ToastContainer } from "../components/ui/Toast";
import CommandPalette from "../components/ui/CommandPalette";
import { checkHealth } from "../lib/api/client";
import { RefreshCw, WifiOff } from "lucide-react";

/** Shell utama — sidebar + header + command palette + status koneksi + konten halaman */
export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");
  const location = useLocation();

  const probe = useCallback(() => {
    setApiStatus("checking");
    checkHealth()
      .then(() => setApiStatus("ok"))
      .catch(() => setApiStatus("down"));
  }, []);

  useEffect(() => {
    probe();
  }, [probe]);

  return (
    <div className="flex min-h-screen bg-bg text-fg">
      <a href="#main-content" className="skip-link">
        Langsung ke konten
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
          <div className="border-b border-warning-border bg-warning-bg/70 px-5 sm:px-8 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-fg print:hidden animate-fade-in">
            <span className="inline-flex items-center gap-2 text-fg-2">
              <WifiOff size={14} className="text-warning shrink-0" />
              <span>
                Backend API belum merespons di port 8000. Pastikan server FastAPI berjalan untuk fitur analisis server, ML, pustaka, vision, dan ekspor node. Mode pratinjau & Editor Python lokal tetap tersedia.
              </span>
            </span>
            <button
              type="button"
              onClick={probe}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-warning-border bg-surface text-fg hover:border-line-strong transition-colors cursor-pointer active:scale-[0.98]"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <RefreshCw size={12} />
              Periksa ulang
            </button>
          </div>
        )}

        <main
          id="main-content"
          className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-7 lg:px-10 py-6 sm:py-8 print:max-w-none print:px-0 print:py-0"
          tabIndex={-1}
        >
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      <CommandPalette onCheckApi={probe} />
      <ToastContainer />
    </div>
  );
}
