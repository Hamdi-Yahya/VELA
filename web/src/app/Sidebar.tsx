import type { ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  LayoutDashboard,
  Search,
  Database,
  BarChart2,
  Cpu,
  BookOpen,
  Compass,
  FileText,
  Eye,
  Code2,
  Network,
  Sparkles,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react";
import { useUiStore } from "../lib/store/useUiStore";
import { useDatasetStore } from "../lib/store/useDatasetStore";
import { useResearchStore } from "../lib/store/useResearchStore";
import { formatInt } from "../lib/format";

type CompassTone = "neutral" | "empiris" | "literatur";

type NavItem = {
  to: string;
  label: string;
  hint: string;
  icon: ReactNode;
  needsDataset?: boolean;
};

type NavGroup = {
  label: string;
  compass: CompassTone;
  items: NavItem[];
};

const GROUPS: NavGroup[] = [
  {
    label: "Kompas Utama",
    compass: "neutral",
    items: [
      {
        to: "/",
        label: "Overview",
        hint: "Peta kondisi riset, unggah data, dan langkah berikutnya",
        icon: <LayoutDashboard size={16} strokeWidth={1.6} />,
      },
      {
        to: "/tanya-vela",
        label: "Tanya VELA",
        hint: "Asisten AI riset & penjelasan akademik dataset/pustaka (Ctrl+J)",
        icon: <Sparkles size={16} strokeWidth={1.6} />,
      },
    ],
  },
  {
    label: "Eksplorasi Empiris",
    compass: "empiris",
    items: [
      {
        to: "/cari-dataset",
        label: "Cari Dataset",
        hint: "Telusuri dataset publik dari Hugging Face, Kaggle, Zenodo, OpenML",
        icon: <Search size={16} strokeWidth={1.6} />,
      },
      {
        to: "/dataset",
        label: "Dataset",
        hint: "Kamus data, pratinjau tabel, pembersihan, dan riwayat versi",
        icon: <Database size={16} strokeWidth={1.6} />,
        needsDataset: true,
      },
      {
        to: "/analisis",
        label: "Analisis",
        hint: "Kesehatan data, profil distribusi, korelasi, dan uji statistik",
        icon: <BarChart2 size={16} strokeWidth={1.6} />,
        needsDataset: true,
      },
      {
        to: "/ml",
        label: "ML Intelligence",
        hint: "Deteksi tugas, rekomendasi algoritma, dan evaluasi model",
        icon: <Cpu size={16} strokeWidth={1.6} />,
        needsDataset: true,
      },
      {
        to: "/vision",
        label: "Vision",
        hint: "Audit kesiapan dataset citra atau arsip ZIP",
        icon: <Eye size={16} strokeWidth={1.6} />,
      },
    ],
  },
  {
    label: "Eksplorasi Literatur",
    compass: "literatur",
    items: [
      {
        to: "/riset",
        label: "Pustaka & SINTA",
        hint: "Cari paper akademik dan verifikasi akreditasi jurnal SINTA/Scopus",
        icon: <BookOpen size={16} strokeWidth={1.6} />,
      },
      {
        to: "/riset/gap",
        label: "Research Gap",
        hint: "Petakan celah penelitian dari kumpulan literatur",
        icon: <Compass size={16} strokeWidth={1.6} />,
      },
      {
        to: "/laporan",
        label: "Laporan",
        hint: "Susun laporan riset A4 siap cetak PDF atau ekspor HTML",
        icon: <FileText size={16} strokeWidth={1.6} />,
        needsDataset: true,
      },
    ],
  },
  {
    label: "Workspace Studio",
    compass: "empiris",
    items: [
      {
        to: "/editor",
        label: "Editor Analisis",
        hint: "Notebook Python interaktif (Pyodide) langsung di browser",
        icon: <Code2 size={16} strokeWidth={1.6} />,
      },
      {
        to: "/node-editor",
        label: "Node Editor",
        hint: "Rancang arsitektur pipeline ML berbasis visual node",
        icon: <Network size={16} strokeWidth={1.6} />,
      },
    ],
  },
];

const FOOTER_ITEM: NavItem = {
  to: "/tentang",
  label: "Tentang VELA",
  hint: "Filosofi VELA, glosarium istilah riset, dan penyimpanan lokal",
  icon: <Info size={16} strokeWidth={1.6} />,
};

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/** Sidebar Dual-Compass VELA (252px expanded / 68px collapsed + mobile drawer) */
export default function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);

  const analysis = useDatasetStore((s) => s.analysis);
  const researchResult = useResearchStore((s) => s.result);
  const location = useLocation();
  const navigate = useNavigate();

  const hasDataset = !!analysis;
  const criticalCount = analysis
    ? analysis.quality.filter((q) => q.severity === "critical").length
    : 0;
  const issueCount = analysis
    ? analysis.quality.filter(
        (q) => q.severity === "critical" || q.severity === "warning"
      ).length
    : 0;
  const paperCount = researchResult?.papers?.length ?? 0;

  const getCountLabel = (item: NavItem): string | null => {
    if (item.to === "/dataset" && analysis && issueCount > 0)
      return String(issueCount);
    if (item.to === "/riset" && paperCount > 0) return String(paperCount);
    return null;
  };

  const checkActive = (to: string): boolean => {
    if (to === "/") return location.pathname === "/";
    if (to === "/riset")
      return (
        location.pathname === "/riset" && !location.search.includes("tab=gap")
      );
    if (to === "/riset/gap")
      return (
        location.pathname === "/riset" && location.search.includes("tab=gap")
      );
    return location.pathname.startsWith(to);
  };

  const renderLink = (
    item: NavItem,
    compass: CompassTone,
    expanded: boolean,
    isMobile: boolean
  ) => {
    const isActive = checkActive(item.to);
    const countLabel = getCountLabel(item);

    const activeClasses =
      compass === "literatur"
        ? "bg-literatur-bg text-fg font-semibold border-l-[2.5px] border-l-literatur-vivid pl-[9px]"
        : compass === "empiris"
          ? "bg-empiris-bg text-fg font-semibold border-l-[2.5px] border-l-empiris-vivid pl-[9px]"
          : "bg-subtle text-fg font-semibold border-l-[2.5px] border-l-line-strong pl-[9px]";

    const activeIconClass =
      compass === "literatur"
        ? "text-literatur"
        : compass === "empiris"
          ? "text-empiris"
          : "text-fg";

    const linkEl = (
      <NavLink
        to={item.to}
        end={item.to === "/"}
        onClick={() => isMobile && onCloseMobile()}
        className={[
          "flex items-center gap-2.5 py-2 text-[13px] transition-all duration-[130ms] ease-out",
          expanded ? "px-2.5" : "justify-center px-2",
          isActive
            ? activeClasses
            : "text-fg-2 hover:bg-subtle hover:text-fg",
        ].join(" ")}
        style={{ borderRadius: "var(--radius-sm)" }}
      >
        <span className={`shrink-0 ${isActive ? activeIconClass : ""}`}>
          {item.icon}
        </span>
        {expanded && (
          <>
            <span className="truncate">{item.label}</span>
            {countLabel ? (
              <span
                className={[
                  "ml-auto text-[11px] font-semibold tabular-nums px-1.5 py-0.5 leading-none shrink-0 border",
                  compass === "literatur"
                    ? "bg-literatur-bg text-literatur border-literatur-border"
                    : "bg-empiris-bg text-empiris border-empiris-border",
                ].join(" ")}
                style={{ borderRadius: 999 }}
              >
                {countLabel}
              </span>
            ) : (
              item.needsDataset &&
              !hasDataset && (
                <span
                  className="ml-auto w-1.5 h-1.5 rounded-full bg-line shrink-0"
                  title="Membutuhkan dataset aktif"
                  aria-label="Membutuhkan dataset aktif"
                />
              )
            )}
          </>
        )}
      </NavLink>
    );

    if (!expanded) {
      return (
        <li key={item.to}>
          <Tooltip.Root delayDuration={150}>
            <Tooltip.Trigger asChild>{linkEl}</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                side="right"
                sideOffset={8}
                className="z-50 max-w-[230px] bg-surface border border-line px-3 py-2 text-left vela-panel-enter"
                style={{
                  borderRadius: "var(--radius-sm)",
                  boxShadow: "var(--popover-shadow)",
                }}
              >
                <p className="text-xs font-semibold text-fg">
                  {item.label}
                  {item.needsDataset && !hasDataset ? " (butuh dataset)" : ""}
                </p>
                <p className="text-xs text-muted mt-0.5 leading-snug">
                  {item.hint}
                </p>
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </li>
      );
    }

    return <li key={item.to}>{linkEl}</li>;
  };

  const navContent = (isMobile: boolean) => {
    const expanded = isMobile || !collapsed;

    return (
      <div className="flex flex-col h-full">
        {/* Brand Header 56px */}
        <div className="flex items-center justify-between px-3.5 h-14 border-b border-line shrink-0">
          {expanded ? (
            <NavLink
              to="/"
              onClick={() => isMobile && onCloseMobile()}
              className="flex items-center gap-2.5 min-w-0 group"
            >
              <img
                src="/vela-mark.png"
                alt="Logo VELA"
                className="w-7 h-7 object-contain shrink-0 transition-transform duration-150 group-hover:scale-105"
              />
              <div className="flex flex-col min-w-0">
                <span className="text-[15px] font-extrabold text-fg tracking-[0.08em] leading-none font-display">
                  VELA
                </span>
                <span className="text-[10px] text-muted truncate leading-tight mt-0.5">
                  Visual &amp; Literature
                </span>
              </div>
            </NavLink>
          ) : (
            <NavLink
              to="/"
              className="mx-auto flex items-center justify-center"
              title="VELA — Beranda"
            >
              <img
                src="/vela-mark.png"
                alt="Logo VELA"
                className="w-6 h-6 object-contain"
              />
            </NavLink>
          )}

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="text-muted hover:text-fg transition-colors duration-[120ms] ease-out p-1 ml-auto cursor-pointer"
              style={{ borderRadius: "var(--radius-sm)" }}
              aria-label="Tutup menu"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          ) : (
            expanded && (
              <button
                type="button"
                onClick={toggle}
                className="text-muted hover:text-fg hover:bg-subtle transition-colors duration-[120ms] ease-out p-1.5 ml-auto cursor-pointer"
                style={{ borderRadius: "var(--radius-sm)" }}
                aria-label="Ciutkan sidebar"
                title="Ciutkan sidebar"
              >
                <PanelLeftClose size={15} strokeWidth={1.5} />
              </button>
            )
          )}
        </div>

        {/* Tombol expand saat mode ciut */}
        {!expanded && !isMobile && (
          <div className="px-2 pt-2.5">
            <button
              type="button"
              onClick={toggle}
              className="w-full flex items-center justify-center py-1.5 text-muted hover:text-fg hover:bg-subtle transition-colors cursor-pointer"
              style={{ borderRadius: "var(--radius-sm)" }}
              aria-label="Perluas sidebar"
              title="Perluas sidebar"
            >
              <PanelLeftOpen size={15} strokeWidth={1.5} />
            </button>
          </div>
        )}

        {/* Kartu Konteks Dataset Aktif (hanya saat diperluas) */}
        {expanded && (
          <div className="px-3 pt-3.5 pb-1">
            {analysis ? (
              <button
                type="button"
                onClick={() => {
                  navigate("/dataset");
                  if (isMobile) onCloseMobile();
                }}
                className="w-full text-left p-2.5 bg-subtle/80 hover:bg-subtle border border-line hover:border-empiris-border transition-colors cursor-pointer"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-empiris">
                    <FileSpreadsheet size={12} strokeWidth={1.75} />
                    Dataset Aktif
                  </span>
                  <span
                    className={[
                      "w-2 h-2 rounded-full shrink-0",
                      criticalCount > 0
                        ? "bg-critical"
                        : issueCount > 0
                          ? "bg-warning"
                          : "bg-good",
                    ].join(" ")}
                    title={
                      criticalCount > 0
                        ? "Ada temuan kritis"
                        : issueCount > 0
                          ? "Ada peringatan kualitas"
                          : "Kualitas baik"
                    }
                  />
                </div>
                <p className="text-xs font-semibold text-fg truncate mt-1">
                  {analysis.filename}
                </p>
                <p className="text-[11px] text-muted tabular-nums mt-0.5">
                  {formatInt(analysis.profile.rows)} baris ·{" "}
                  {formatInt(analysis.profile.columns)} kolom
                </p>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  navigate("/");
                  if (isMobile) onCloseMobile();
                }}
                className="w-full text-left p-2.5 bg-subtle/50 hover:bg-empiris-bg/60 border border-dashed border-line hover:border-empiris-border transition-colors cursor-pointer group"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex items-center gap-2 text-xs font-medium text-fg-2 group-hover:text-empiris">
                  <Upload size={13} strokeWidth={1.6} className="shrink-0" />
                  <span className="truncate">Muat dataset CSV…</span>
                </div>
              </button>
            )}
          </div>
        )}

        {/* Daftar grup navigasi Dual-Compass */}
        <nav
          className="flex flex-col gap-4 py-3.5 px-3 flex-1 overflow-y-auto"
          aria-label="Navigasi utama VELA"
        >
          {GROUPS.map((group) => {
            const dotClass =
              group.compass === "empiris"
                ? "bg-empiris-vivid"
                : group.compass === "literatur"
                  ? "bg-literatur-vivid"
                  : null;

            return (
              <div key={group.label}>
                {expanded ? (
                  <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted px-2.5 mb-1.5">
                    {dotClass && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotClass}`}
                        aria-hidden
                      />
                    )}
                    {group.label}
                  </p>
                ) : (
                  <div className="h-px bg-line mx-1.5 mb-2" aria-hidden />
                )}
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((item) =>
                    renderLink(item, group.compass, expanded, isMobile)
                  )}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Footer item: Tentang VELA */}
        <div className="p-2.5 border-t border-line shrink-0">
          <ul>{renderLink(FOOTER_ITEM, "neutral", expanded, isMobile)}</ul>
        </div>
      </div>
    );
  };

  return (
    <Tooltip.Provider delayDuration={150}>
      {/* Desktop sidebar >= 1024px */}
      <aside
        data-tour="sidebar"
        className="hidden lg:flex flex-col bg-surface border-r border-line h-screen sticky top-0 shrink-0 transition-[width] duration-[180ms] ease-out print:hidden"
        style={{ width: collapsed ? 68 : 252 }}
      >
        {navContent(false)}
      </aside>

      {/* Drawer untuk tablet & mobile < 1024px */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden
          />
          <aside
            className="fixed inset-y-0 left-0 w-68 max-w-[85vw] bg-surface border-r border-line z-10"
            style={{ boxShadow: "var(--popover-shadow)" }}
          >
            {navContent(true)}
          </aside>
        </div>
      )}
    </Tooltip.Provider>
  );
}
