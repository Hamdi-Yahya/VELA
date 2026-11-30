import { useLocation } from "react-router-dom";
import { Menu, Search, ChevronRight, RefreshCw, MessageSquareText } from "lucide-react";
import DatasetSwitcher from "../components/ui/DatasetSwitcher";
import ThemeToggle from "../components/ui/ThemeToggle";
import { useUiStore } from "../lib/store/useUiStore";

export type ApiStatus = "checking" | "ok" | "down";

interface HeaderProps {
  onOpenMobileMenu: () => void;
  apiStatus: ApiStatus;
  onCheckApi: () => void;
}

type CompassTone = "neutral" | "empiris" | "literatur";

const ROUTE_META: Record<
  string,
  { group: string; title: string; compass: CompassTone }
> = {
  "/workspace": { group: "Workspace", title: "Overview", compass: "neutral" },
  "/": { group: "Workspace", title: "Overview", compass: "neutral" },
  "/tanya-vela": {
    group: "Alat Tambahan",
    title: "Tanya VELA",
    compass: "empiris",
  },
  "/cari-dataset": {
    group: "Eksplorasi Empiris",
    title: "Dataset Search",
    compass: "empiris",
  },
  "/dataset": {
    group: "Workspace",
    title: "Dataset",
    compass: "empiris",
  },
  "/analisis": {
    group: "Workspace",
    title: "Analysis",
    compass: "empiris",
  },
  "/ml": {
    group: "Workspace",
    title: "ML Intelligence",
    compass: "empiris",
  },
  "/vision": {
    group: "Workspace",
    title: "Vision Intelligence",
    compass: "empiris",
  },
  "/riset": {
    group: "Riset & Publikasi",
    title: "Academic Research",
    compass: "literatur",
  },
  "/laporan": {
    group: "Riset & Publikasi",
    title: "Research Report",
    compass: "literatur",
  },
  "/editor": {
    group: "Alat Tambahan",
    title: "Editor Analysis",
    compass: "empiris",
  },
  "/node-editor": {
    group: "Alat Tambahan",
    title: "Node Editor",
    compass: "empiris",
  },
  "/pengaturan": {
    group: "Panduan",
    title: "Pengaturan",
    compass: "neutral",
  },
  "/tentang": {
    group: "Panduan",
    title: "VELA",
    compass: "neutral",
  },
};

const ANALYSIS_TABS: Record<string, string> = {
  diagnosis: "Ringkasan kesehatan",
  statistik: "Statistik deskriptif",
  visualisasi: "Visualisasi grafik",
  distribusi: "Sebaran nilai",
  kosong: "Nilai kosong",
  outlier: "Outlier",
  duplikat: "Duplikat",
  korelasi: "Korelasi & asosiasi",
  inferensial: "Uji inferensial",
  fingerprint: "Fingerprint",
};

function resolveBreadcrumb(pathname: string, search: string): {
  group: string;
  title: string;
  compass: CompassTone;
  sub?: string;
} {
  if (pathname.startsWith("/analisis")) {
    const seg = pathname.split("/")[2];
    return {
      group: "Workspace",
      title: "Analysis",
      compass: "empiris",
      sub: seg ? ANALYSIS_TABS[seg] ?? seg : undefined,
    };
  }
  if (pathname === "/riset" && search.includes("tab=gap")) {
    return {
      group: "Riset & Publikasi",
      title: "Research Gap",
      compass: "literatur",
    };
  }
  const exact = ROUTE_META[pathname];
  if (exact) return exact;
  return { group: "Kompas Utama", title: "VELA", compass: "neutral" };
}

/** Header atas VELA 56px — permukaan transparan presisi, Breadcrumb Dual-Compass, Command Bar, & Status Engine */
export default function Header({
  onOpenMobileMenu,
  apiStatus,
  onCheckApi,
}: HeaderProps) {
  const location = useLocation();
  const openPalette = useUiStore((s) => s.setCommandPaletteOpen);
  const toggleCopilot = useUiStore((s) => s.toggleCopilot);
  const crumb = resolveBreadcrumb(location.pathname, location.search);

  const statusText =
    apiStatus === "ok"
      ? "Engine aktif"
      : apiStatus === "checking"
        ? "Memeriksa…"
        : "Mode lokal";

  return (
    <header className="h-14 flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 lg:px-9 bg-[var(--canvas)] shrink-0 sticky top-0 z-30 print:hidden overflow-x-clip">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="vela-pressable lg:hidden shrink-0 text-fg-2 hover:text-fg hover:bg-subtle p-1.5 border border-line cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Buka menu navigasi"
        >
          <Menu size={16} strokeWidth={1.6} />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="hidden sm:flex items-center gap-1.5 text-[12px] min-w-0"
        >
          <span className="inline-flex items-center gap-1.5 text-muted shrink-0">
            {crumb.group}
          </span>
          <ChevronRight
            size={12}
            strokeWidth={1.6}
            className="text-muted/60 shrink-0"
            aria-hidden
          />
          <span className="font-medium text-fg-2 truncate">{crumb.title}</span>
          {crumb.sub && (
            <>
              <ChevronRight
                size={12}
                strokeWidth={1.6}
                className="text-muted/60 shrink-0"
                aria-hidden
              />
              <span className="text-muted truncate">{crumb.sub}</span>
            </>
          )}
        </nav>

        <span className="sm:hidden flex items-center gap-1.5 text-xs font-semibold text-fg tracking-tight min-w-0">
          <img
            src="/vela-mark.png"
            alt=""
            className="w-4 h-4 object-contain shrink-0"
          />
          <span className="truncate hidden min-[440px]:inline">
            {crumb.title}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
        <DatasetSwitcher />

        <button
          type="button"
          data-tour="quick-search"
          onClick={() => openPalette(true)}
          className="vela-pressable inline-flex items-center justify-center w-9 h-9 text-fg-2 hover:text-fg bg-subtle hover:bg-subtle/80 border border-line cursor-pointer rounded-full"
          aria-label="Buka pencarian cepat (Ctrl+K)"
          title="Cari halaman atau aksi (Ctrl+K)"
        >
          <Search size={15} strokeWidth={1.7} className="shrink-0" />
        </button>

        <ThemeToggle />

        <button
          type="button"
          onClick={onCheckApi}
          disabled={apiStatus === "checking"}
          className="vela-pressable inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-fg-2 hover:text-fg bg-subtle hover:bg-subtle/80 border border-line cursor-pointer disabled:cursor-wait rounded-full"
          title="Status koneksi backend API VELA. Klik untuk periksa ulang."
          aria-label={`Status server: ${statusText}. Klik untuk periksa ulang.`}
        >
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
            {apiStatus === "ok" && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-good opacity-40" />
            )}
            <span
              className={[
                "relative inline-flex rounded-full h-2 w-2",
                apiStatus === "ok"
                  ? "bg-good"
                  : apiStatus === "down"
                    ? "bg-warning"
                    : "bg-muted",
              ].join(" ")}
            />
          </span>
          <span className="hidden md:inline">{statusText}</span>
          {apiStatus === "down" && <RefreshCw size={11} strokeWidth={1.6} />}
        </button>

        <button
          type="button"
          onClick={toggleCopilot}
          className="vela-pressable inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-empiris bg-empiris-bg hover:border-empiris border border-empiris-border cursor-pointer rounded-full"
          aria-label="Buka panel asisten Tanya VELA (Ctrl+J)"
          title="Tanya VELA Copilot (Ctrl+J)"
        >
          <MessageSquareText size={13} strokeWidth={1.8} className="shrink-0" />
          <span className="hidden xl:inline">Tanya VELA</span>
        </button>
      </div>
    </header>
  );
}
