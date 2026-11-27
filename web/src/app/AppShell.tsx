import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { ToastContainer } from "../components/ui/Toast";
import { checkHealth } from "../lib/api/client";
import { RefreshCw } from "lucide-react";

/** Shell utama — sidebar + header + status koneksi + konten halaman */
export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<"checking" | "ok" | "down">("checking");

  const probe = () => {
    setApiStatus("checking");
    checkHealth()
      .then(() => setApiStatus("ok"))
      .catch(() => setApiStatus("down"));
  };

  useEffect(() => {
    probe();
  }, []);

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
        <Header onOpenMobileMenu={() => setMobileOpen(true)} />

        {apiStatus === "down" && (
          <div className="border-b border-line bg-subtle px-5 sm:px-8 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-fg-2 print:hidden">
            <span>
              Backend API belum merespons di port 8000. Pastikan server FastAPI berjalan untuk memakai analisis, ML, pustaka, vision, dan ekspor node.
            </span>
            <button
              type="button"
              onClick={probe}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-line bg-surface text-fg hover:border-line-strong cursor-pointer"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <RefreshCw size={12} />
              Periksa ulang
            </button>
          </div>
        )}

        <main
          id="main-content"
          className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 lg:px-10 py-7 sm:py-9 print:max-w-none print:px-0 print:py-0"
          tabIndex={-1}
        >
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
