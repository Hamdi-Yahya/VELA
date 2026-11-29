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
        hint: "Ringkasan kondisi data dan langkah berikutnya",
        icon: <LayoutDashboard size={16} strokeWidth={1.5} />,
      },
    ],
  },
  {
    label: "Data",
    items: [
      {
        to: "/cari-dataset",
        label: "Cari Dataset",
        hint: "Cari dataset publik dari Hugging Face, Kaggle, Zenodo, OpenML",
        icon: <Search size={16} strokeWidth={1.5} />,
      },
      {
        to: "/dataset",
        label: "Dataset",
        hint: "Kamus data, pratinjau, pembersihan, dan riwayat versi",
        icon: <Database size={16} strokeWidth={1.5} />,
        needsDataset: true,
      },
      {
        to: "/analisis",
        label: "Analisis",
        hint: "Diagnosis, statistik, sebaran nilai, kosong, outlier, korelasi",
        icon: <BarChart2 size={16} strokeWidth={1.5} />,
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
        hint: "Deteksi tugas, rekomendasi metode, uji model, dan katalog",
        icon: <Cpu size={16} strokeWidth={1.5} />,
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
        hint: "Cari paper akademik dan verifikasi jurnal SINTA",
        icon: <BookOpen size={16} strokeWidth={1.5} />,
      },
      {
        to: "/riset/gap",
        label: "Research Gap",
        hint: "Temukan celah penelitian dari literatur terkait",
        icon: <Compass size={16} strokeWidth={1.5} />,
      },
      {
        to: "/laporan",
        label: "Laporan",
        hint: "Pratinjau laporan A4 siap cetak PDF atau unduh HTML",
        icon: <FileText size={16} strokeWidth={1.5} />,
        needsDataset: true,
      },
    ],
  },
  {
    label: "Alat",
    items: [
      {
        to: "/editor",
        label: "Editor Analisis",
        hint: "Notebook Python lokal (Pyodide) di browser",
        icon: <Code2 size={16} strokeWidth={1.5} />,
      },
      {
        to: "/node-editor",
        label: "Node Editor",
        hint: "Rancang pipeline ML visual berbasis node",
        icon: <Network size={16} strokeWidth={1.5} />,
      },
      {
        to: "/vision",
        label: "Vision",
        hint: "Audit kesiapan dataset gambar atau arsip ZIP",
        icon: <Eye size={16} strokeWidth={1.5} />,
      },
    ],
  },
  {
    label: "Lainnya",
    items: [
      {
        to: "/tentang",
        label: "Tentang",
        hint: "Informasi DORA, glosarium istilah, dan penyimpanan lokal",
        icon: <Info size={16} strokeWidth={1.5} />,
      },
    ],
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/** Sidebar navigasi utama sesuai design.md §6.1–§6.2 (240px / 64px ciut + drawer <1024px) */
export default function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);

  const analysis = useDatasetStore((s) => s.analysis);
  const researchResult = useResearchStore((s) => s.result);
  const location = useLocation();

  const hasDataset = !!analysis;
  const issueCount = analysis
    ? analysis.quality.filter((q) => q.severity === "critical" || q.severity === "warning").length
    : 0;
  const paperCount = researchResult?.papers?.length ?? 0;

  const getCountLabel = (item: NavItem): string | null => {
    if (item.to === "/dataset" && analysis && issueCount > 0) return String(issueCount);
    if (item.to === "/riset" && paperCount > 0) return String(paperCount);
    return null;
  };

  const navContent = (isMobile: boolean) => {
    const expanded = isMobile || !collapsed;
    return (
      <div className="flex flex-col h-full">
        {/* Header logo 56px */}
        <div className="flex items-center justify-between px-4 h-14 border-b border-line shrink-0">
          {expanded && (
            <NavLink
              to="/"
              onClick={() => isMobile && onCloseMobile()}
              className="flex items-center gap-2 min-w-0"
            >
              <img
                src="/dora-mark.png"
                alt="Logo DORA"
                className="w-5 h-5 object-contain shrink-0"
              />
              <span className="text-sm font-semibold text-fg tracking-tight truncate font-display">
                DORA
              </span>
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
            <button
              type="button"
              onClick={toggle}
              className={[
                "text-muted hover:text-fg transition-colors duration-[120ms] ease-out p-1 cursor-pointer",
                expanded ? "ml-auto" : "mx-auto",
              ].join(" ")}
              style={{ borderRadius: "var(--radius-sm)" }}
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            >
              {collapsed ? (
                <PanelLeftOpen size={16} strokeWidth={1.5} />
              ) : (
                <PanelLeftClose size={16} strokeWidth={1.5} />
              )}
            </button>
          )}
        </div>

        {/* Daftar grup navigasi */}
        <nav
          className="flex flex-col gap-5 py-5 px-3 flex-1 overflow-y-auto"
          aria-label="Navigasi utama"
        >
          {GROUPS.map((group) => (
            <div key={group.label}>
              {expanded ? (
                <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted px-2.5 mb-1.5">
                  {group.label}
                </p>
              ) : (
                <div className="h-px bg-line mx-1.5 mb-2" aria-hidden />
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

                  const countLabel = getCountLabel(item);

                  const linkEl = (
                    <NavLink
                      to={item.to}
                      end={item.to === "/"}
                      onClick={() => isMobile && onCloseMobile()}
                      className={[
                        "flex items-center gap-2.5 py-2 text-[13px] transition-colors duration-[120ms] ease-out",
                        expanded ? "px-2.5" : "justify-center px-2",
                        isActive
                          ? "bg-subtle text-fg font-semibold border-l-2 border-line-strong pl-2"
                          : "text-fg-2 hover:bg-subtle hover:text-fg",
                      ].join(" ")}
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      {expanded && (
                        <>
                          <span className="truncate">{item.label}</span>
                          {countLabel ? (
                            <span className="ml-auto text-[11px] font-medium tabular-nums text-fg-2 bg-bg border border-line px-1.5 py-0.5 leading-none shrink-0" style={{ borderRadius: "var(--radius-sm)" }}>
                              {countLabel}
                            </span>
                          ) : (
                            item.needsDataset &&
                            !hasDataset && (
                              <span
                                className="ml-auto text-[11px] text-muted shrink-0"
                                title="Membutuhkan dataset aktif"
                              >
                                butuh data
                              </span>
                            )
                          )}
                        </>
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
                              sideOffset={8}
                              className="z-50 max-w-[220px] bg-surface border border-line px-3 py-2 text-left dora-panel-enter"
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
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    );
  };

  return (
    <Tooltip.Provider delayDuration={180}>
      {/* Desktop sidebar >= 1024px (design.md §6.1–§6.2) */}
      <aside
        className="hidden lg:flex flex-col bg-surface border-r border-line h-screen sticky top-0 shrink-0 transition-[width] duration-[180ms] ease-out print:hidden"
        style={{ width: collapsed ? 64 : 240 }}
      >
        {navContent(false)}
      </aside>

      {/* Drawer untuk tablet & mobile < 1024px */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-inverse/40"
            onClick={onCloseMobile}
            aria-hidden
          />
          <aside
            className="fixed inset-y-0 left-0 w-64 max-w-[85vw] bg-surface border-r border-line z-10"
            style={{ boxShadow: "var(--popover-shadow)" }}
          >
            {navContent(true)}
          </aside>
        </div>
      )}
    </Tooltip.Provider>
  );
}
