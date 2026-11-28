import { useLocation } from "react-router-dom";
import { Menu, Search, ChevronRight, RefreshCw } from "lucide-react";
import DatasetSwitcher from "../components/ui/DatasetSwitcher";
import ThemeToggle from "../components/ui/ThemeToggle";
import { useUiStore } from "../lib/store/useUiStore";

export type ApiStatus = "checking" | "ok" | "down";

interface HeaderProps {
  onOpenMobileMenu: () => void;
  apiStatus: ApiStatus;
  onCheckApi: () => void;
}

const ROUTE_META: Record<string, { group: string; title: string }> = {
  "/": { group: "Studio", title: "Overview" },
  "/cari-dataset": { group: "Data", title: "Cari Dataset" },
  "/dataset": { group: "Data", title: "Dataset & Pembersihan" },
  "/analisis": { group: "Data", title: "Analisis" },
  "/ml": { group: "Model", title: "ML Intelligence" },
  "/riset": { group: "Riset", title: "Pustaka" },
  "/laporan": { group: "Riset", title: "Laporan" },
  "/vision": { group: "Studio Alat", title: "Vision" },
  "/editor": { group: "Studio Alat", title: "Editor Analisis" },
  "/node-editor": { group: "Studio Alat", title: "Node Editor" },
  "/tentang": { group: "Lainnya", title: "Tentang" },
};

const ANALYSIS_TABS: Record<string, string> = {
  diagnosis: "Diagnosis",
  statistik: "Statistik",
  visualisasi: "Visualisasi",
  distribusi: "Distribusi",
  kosong: "Nilai Kosong",
  outlier: "Outlier",
  duplikat: "Duplikat",
  korelasi: "Korelasi",
  inferensial: "Uji Inferensial",
  fingerprint: "Fingerprint",
};

function resolveBreadcrumb(pathname: string, search: string): {
  group: string;
  title: string;
  sub?: string;
} {
  if (pathname.startsWith("/analisis")) {
    const seg = pathname.split("/")[2];
    return {
      group: "Data",
      title: "Analisis",
      sub: seg ? ANALYSIS_TABS[seg] ?? seg : undefined,
    };
  }
  if (pathname === "/riset" && search.includes("tab=gap")) {
    return { group: "Riset", title: "Research Gap" };
  }
  const exact = ROUTE_META[pathname];
  if (exact) return exact;
  return { group: "Studio", title: "DORA" };
}

/** Header modern studio — breadcrumb dinamis, Ctrl+K, status API interaktif, switcher dataset, dan tema */
export default function Header({
  onOpenMobileMenu,
  apiStatus,
  onCheckApi,
}: HeaderProps) {
  const location = useLocation();
  const openPalette = useUiStore((s) => s.setCommandPaletteOpen);
  const crumb = resolveBreadcrumb(location.pathname, location.search);

  const statusConfig = {
    ok: {
      dot: "bg-good",
      label: "API Aktif",
      tone: "text-fg-2 hover:text-fg border-line hover:border-good-border hover:bg-good-bg/50",
      title: "Backend FastAPI terhubung. Klik untuk cek ulang.",
    },
    checking: {
      dot: "bg-warning animate-pulse",
      label: "Memeriksa…",
      tone: "text-warning border-warning-border bg-warning-bg/50",
      title: "Sedang memeriksa koneksi ke backend API…",
    },
    down: {
      dot: "bg-critical",
      label: "API Offline",
      tone: "text-critical border-critical-border bg-critical-bg hover:opacity-90",
      title: "Backend API belum merespons. Klik untuk cek ulang.",
    },
  }[apiStatus];

  return (
    <header className="h-14 flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 border-b border-line glass-header shrink-0 sticky top-0 z-30 print:hidden">
      {/* Left: mobile button + dynamic breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden text-fg-2 hover:text-fg hover:bg-subtle p-1.5 border border-line transition-colors cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Buka menu navigasi"
        >
          <Menu size={16} />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="hidden sm:flex items-center gap-1.5 text-xs min-w-0"
        >
          <span className="text-muted shrink-0">{crumb.group}</span>
          <ChevronRight size={13} className="text-muted/60 shrink-0" aria-hidden />
          <span className="font-semibold text-fg truncate">{crumb.title}</span>
          {crumb.sub && (
            <>
              <ChevronRight size={13} className="text-muted/60 shrink-0" aria-hidden />
              <span className="text-accent font-medium truncate">{crumb.sub}</span>
            </>
          )}
        </nav>

        <span className="sm:hidden text-sm font-semibold text-fg tracking-tight truncate">
          {crumb.title}
        </span>
      </div>

      {/* Right: dataset switcher, Ctrl+K, API status pill, theme toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <DatasetSwitcher />

        <button
          type="button"
          onClick={() => openPalette(true)}
          className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-muted hover:text-fg bg-subtle/75 hover:bg-subtle border border-line hover:border-line-hover transition-all cursor-pointer active:scale-[0.98]"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Buka pencarian cepat (Ctrl+K)"
          title="Pencarian cepat & perintah (Ctrl+K)"
        >
          <Search size={13} className="text-accent shrink-0" />
          <span className="hidden lg:inline">Cari cepat…</span>
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-surface border border-line rounded text-muted leading-none">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onCheckApi}
          disabled={apiStatus === "checking"}
          className={[
            "inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border transition-all cursor-pointer active:scale-[0.98] disabled:cursor-wait",
            statusConfig.tone,
          ].join(" ")}
          style={{ borderRadius: "var(--radius-sm)" }}
          title={statusConfig.title}
          aria-label={statusConfig.title}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusConfig.dot}`} aria-hidden />
          <span className="hidden md:inline font-medium">{statusConfig.label}</span>
          {apiStatus === "down" && <RefreshCw size={11} className="shrink-0" />}
        </button>

        <ThemeToggle />
      </div>
    </header>
  );
}
