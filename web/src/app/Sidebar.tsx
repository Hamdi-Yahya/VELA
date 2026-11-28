import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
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
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Command,
  Check,
} from "lucide-react";
import { useUiStore } from "../lib/store/useUiStore";
import { useDatasetStore } from "../lib/store/useDatasetStore";
import { useResearchStore } from "../lib/store/useResearchStore";

type NavItem = {
  to: string;
  label: string;
  hint: string;
  icon: ReactNode;
  needsDataset?: boolean;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const GROUPS: NavGroup[] = [
  {
    label: "Mulai",
    items: [
      {
        to: "/",
        label: "Overview",
        hint: "Ringkasan kesehatan data & langkah berikutnya",
        icon: <LayoutDashboard size={16} strokeWidth={1.75} />,
      },
    ],
  },
  {
    label: "Data",
    items: [
      {
        to: "/cari-dataset",
        label: "Cari Dataset",
        hint: "Jelajahi dataset publik Kaggle & Hugging Face",
        icon: <Search size={16} strokeWidth={1.75} />,
      },
      {
        to: "/dataset",
        label: "Dataset",
        hint: "Tabel interaktif, pembersihan & riwayat versi",
        icon: <Database size={16} strokeWidth={1.75} />,
        needsDataset: true,
      },
      {
        to: "/analisis",
        label: "Analisis",
        hint: "Statistik, grafik interaktif, korelasi & uji",
        icon: <BarChart2 size={16} strokeWidth={1.75} />,
        needsDataset: true,
      },
    ],
  },
  {
    label: "Model",
    items: [
      {
        to: "/ml",
        label: "ML Intelligence",
        hint: "Deteksi tugas, rekomendasi & evaluasi model",
        icon: <Cpu size={16} strokeWidth={1.75} />,
        needsDataset: true,
      },
    ],
  },
  {
    label: "Riset",
    items: [
      {
        to: "/riset",
        label: "Pustaka",
        hint: "Pencarian paper akademik & verifikasi SINTA",
        icon: <BookOpen size={16} strokeWidth={1.75} />,
      },
      {
        to: "/riset/gap",
        label: "Research Gap",
        hint: "Identifikasi celah riset dari literatur",
        icon: <Compass size={16} strokeWidth={1.75} />,
      },
      {
        to: "/laporan",
        label: "Laporan",
        hint: "Laporan ringkas siap cetak & PDF",
        icon: <FileText size={16} strokeWidth={1.75} />,
        needsDataset: true,
      },
    ],
  },
  {
    label: "Studio Alat",
    items: [
      {
        to: "/vision",
        label: "Vision",
        hint: "Audit kualitas & kesiapan dataset gambar",
        icon: <Eye size={16} strokeWidth={1.75} />,
      },
      {
        to: "/editor",
        label: "Editor Analisis",
        hint: "Notebook Python interaktif di browser",
        icon: <Code2 size={16} strokeWidth={1.75} />,
      },
      {
        to: "/node-editor",
        label: "Node Editor",
        hint: "Alur kerja ML visual berbasis node",
        icon: <Network size={16} strokeWidth={1.75} />,
      },
    ],
  },
  {
    label: "Lainnya",
    items: [
      {
        to: "/tentang",
        label: "Tentang",
        hint: "Panduan singkat & glosarium istilah data",
        icon: <Info size={16} strokeWidth={1.75} />,
      },
    ],
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/** Sidebar navigasi modern studio dengan badge status langsung, indikator aktif, dan tooltip ciut */
export default function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const openPalette = useUiStore((s) => s.setCommandPaletteOpen);

  const analysis = useDatasetStore((s) => s.analysis);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const researchResult = useResearchStore((s) => s.result);
  const location = useLocation();

  const hasDataset = !!analysis;
  const criticalCount = analysis
    ? analysis.quality.filter((q) => q.severity === "critical").length
    : 0;
  const warningCount = analysis
    ? analysis.quality.filter((q) => q.severity === "warning").length
    : 0;
  const issueCount = criticalCount + warningCount;
  const paperCount = researchResult?.papers?.length ?? 0;
  const gapCount = researchResult?.gaps?.gaps?.length ?? 0;

  const getBadge = (item: NavItem) => {
    if (item.to === "/dataset" && analysis) {
      if (issueCount > 0) {
        return {
          text: String(issueCount),
          tone:
            criticalCount > 0
              ? "bg-critical-bg text-critical border-critical-border"
              : "bg-warning-bg text-warning border-warning-border",
          title: `${issueCount} masalah kualitas data terdeteksi`,
        };
      }
      return {
        text: "OK",
        icon: <Check size={10} />,
        tone: "bg-good-bg text-good border-good-border",
        title: "Kualitas data baik",
      };
    }
    if (item.to === "/ml" && analysis) {
      if (mlEvaluation?.best_method) {
        return {
          text: "Eval",
          tone: "bg-good-bg text-good border-good-border",
          title: "Model telah dievaluasi",
        };
      }
      const recCount = analysis.ml_intelligence?.recommendation?.recommendation_count ?? 0;
      if (recCount > 0) {
        return {
          text: String(recCount),
          tone: "bg-accent-soft text-accent border-accent-border",
          title: `${recCount} rekomendasi model`,
        };
      }
    }
    if (item.to === "/riset" && paperCount > 0) {
      return {
        text: String(paperCount),
        tone: "bg-accent-soft text-accent border-accent-border",
        title: `${paperCount} paper ditemukan`,
      };
    }
    if (item.to === "/riset/gap" && gapCount > 0) {
      return {
        text: String(gapCount),
        tone: "bg-accent-soft text-accent border-accent-border",
        title: `${gapCount} celah riset teridentifikasi`,
      };
    }
    return null;
  };

  const navContent = (isMobile: boolean) => {
    const expanded = isMobile || !collapsed;
    return (
      <div className="flex flex-col h-full">
        {/* Brand bar */}
        <div className="flex items-center justify-between px-3.5 h-14 border-b border-line shrink-0">
          {expanded && (
            <NavLink
              to="/"
              onClick={() => isMobile && onCloseMobile()}
              className="flex items-center gap-2.5 min-w-0 group"
            >
              <div
                className="w-7 h-7 flex items-center justify-center bg-accent-soft border border-accent-border shrink-0 transition-transform group-hover:scale-105"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <img
                  src="/dora-mark.png"
                  alt="Logo DORA"
                  className="w-4 h-4 object-contain"
                />
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm font-bold text-fg tracking-tight truncate">
                  DORA
                </span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-accent-soft text-accent rounded-full leading-none">
                  Studio
                </span>
              </div>
            </NavLink>
          )}
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="text-muted hover:text-fg hover:bg-subtle transition-colors p-1.5 ml-auto cursor-pointer"
              style={{ borderRadius: "var(--radius-sm)" }}
              aria-label="Tutup menu"
            >
              <X size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggle}
              className={[
                "text-muted hover:text-fg hover:bg-subtle transition-colors p-1.5 cursor-pointer",
                expanded ? "ml-auto" : "mx-auto",
              ].join(" ")}
              style={{ borderRadius: "var(--radius-sm)" }}
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            >
              {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          )}
        </div>

        {/* Navigation links */}
        <nav
          className="flex flex-col gap-5 py-4 px-2.5 flex-1 overflow-y-auto"
          aria-label="Navigasi utama"
        >
          {GROUPS.map((group) => (
            <div key={group.label}>
              {expanded ? (
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted/80 px-2.5 mb-1.5">
                  {group.label}
                </p>
              ) : (
                <div className="h-px bg-line/70 mx-2 mb-2" aria-hidden />
              )}
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const isActive =
                    item.to === "/"
                      ? location.pathname === "/"
                      : item.to === "/riset"
                        ? location.pathname === "/riset" &&
                          !location.search.includes("tab=gap")
                        : item.to === "/riset/gap"
                          ? location.pathname === "/riset" &&
                            location.search.includes("tab=gap")
                          : location.pathname.startsWith(item.to);

                  const badge = getBadge(item);

                  const linkEl = (
                    <NavLink
                      to={item.to}
                      end={item.to === "/"}
                      onClick={() => isMobile && onCloseMobile()}
                      className={[
                        "group relative flex items-center gap-2.5 py-2 text-[13px] transition-all duration-150",
                        "focus-visible:outline-2 focus-visible:outline-accent",
                        expanded ? "px-2.5" : "justify-center px-2",
                        isActive
                          ? "bg-accent-soft text-accent font-semibold"
                          : "text-fg-2 hover:bg-subtle hover:text-fg",
                      ].join(" ")}
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      {/* Indikator aktif halus di sisi kiri */}
                      <span
                        aria-hidden
                        className={[
                          "absolute left-0 top-1/2 -translate-y-1/2 w-[3px] rounded-r-full bg-accent transition-all duration-200",
                          isActive ? "h-5 opacity-100" : "h-0 opacity-0",
                        ].join(" ")}
                      />

                      <span
                        className={[
                          "shrink-0 transition-transform duration-150",
                          isActive ? "text-accent" : "text-muted group-hover:text-fg",
                        ].join(" ")}
                      >
                        {item.icon}
                      </span>

                      {expanded && (
                        <>
                          <span className="truncate">{item.label}</span>
                          {badge ? (
                            <span
                              className={`ml-auto inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums px-1.5 py-0.5 border rounded-full leading-none shrink-0 ${badge.tone}`}
                              title={badge.title}
                            >
                              {badge.icon}
                              {badge.text}
                            </span>
                          ) : (
                            item.needsDataset &&
                            !hasDataset && (
                              <span
                                className="ml-auto w-1.5 h-1.5 rounded-full bg-muted/45 shrink-0"
                                title="Membutuhkan dataset aktif"
                                aria-hidden
                              />
                            )
                          )}
                        </>
                      )}

                      {!expanded && badge && (
                        <span
                          aria-hidden
                          className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent ring-2 ring-surface"
                        />
                      )}
                    </NavLink>
                  );

                  if (!expanded) {
                    return (
                      <li key={item.to}>
                        <Tooltip.Root delayDuration={180}>
                          <Tooltip.Trigger asChild>{linkEl}</Tooltip.Trigger>
                          <Tooltip.Portal>
                            <Tooltip.Content
                              side="right"
                              sideOffset={10}
                              className="z-50 max-w-[220px] bg-surface-elevated border border-line px-3 py-2 text-left animate-popover-in"
                              style={{
                                borderRadius: "var(--radius-sm)",
                                boxShadow: "var(--shadow-md)",
                              }}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-fg">
                                  {item.label}
                                </span>
                                {badge && (
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 border rounded-full leading-none ${badge.tone}`}
                                  >
                                    {badge.text}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-muted mt-0.5 leading-snug">
                                {item.hint}
                              </p>
                              <Tooltip.Arrow className="fill-line" />
                            </Tooltip.Content>
                          </Tooltip.Portal>
                        </Tooltip.Root>
                      </li>
                    );
                  }

                  return <li key={item.to}>{linkEl}</li>;
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom quick command trigger */}
        <div className="p-2.5 border-t border-line shrink-0">
          {expanded ? (
            <button
              type="button"
              onClick={() => {
                if (isMobile) onCloseMobile();
                openPalette(true);
              }}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs text-muted hover:text-fg bg-subtle/70 hover:bg-subtle border border-line hover:border-line-hover transition-colors cursor-pointer"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Command size={13} className="text-accent shrink-0" />
                <span>Perintah Cepat</span>
              </span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 bg-surface border border-line rounded text-muted shrink-0">
                Ctrl K
              </kbd>
            </button>
          ) : (
            <Tooltip.Root delayDuration={180}>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  onClick={() => openPalette(true)}
                  className="w-full flex items-center justify-center p-2 text-muted hover:text-accent hover:bg-accent-soft transition-colors cursor-pointer"
                  style={{ borderRadius: "var(--radius-sm)" }}
                  aria-label="Buka Perintah Cepat (Ctrl+K)"
                >
                  <Command size={15} />
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="right"
                  sideOffset={10}
                  className="z-50 bg-surface-elevated border border-line px-2.5 py-1.5 text-xs text-fg animate-popover-in"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    boxShadow: "var(--shadow-md)",
                  }}
                >
                  Perintah Cepat (Ctrl+K)
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          )}
        </div>
      </div>
    );
  };

  return (
    <Tooltip.Provider delayDuration={200}>
      <aside
        className="hidden md:flex flex-col bg-surface border-r border-line h-screen sticky top-0 shrink-0 transition-[width] duration-200 ease-out print:hidden"
        style={{ width: collapsed ? 68 : 244 }}
      >
        {navContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden print:hidden">
          <div
            className="fixed inset-0 bg-inverse/45 backdrop-blur-[2px] animate-fade-in"
            onClick={onCloseMobile}
            aria-hidden
          />
          <aside
            className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-surface border-r border-line z-10"
            style={{ boxShadow: "var(--shadow-lg)" }}
          >
            {navContent(true)}
          </aside>
        </div>
      )}
    </Tooltip.Provider>
  );
}
