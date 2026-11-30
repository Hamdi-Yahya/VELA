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
  Settings,
  Info,
  Globe,
  PanelLeftClose,
  PanelLeftOpen,
  FileSpreadsheet,
  Upload,
  ChevronRight,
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
        to: "/workspace",
        label: "Overview",
        hint: "Peta kondisi riset, unggah data, dan langkah berikutnya",
        icon: <LayoutDashboard size={15} strokeWidth={1.7} />,
      },
      {
        to: "/tanya-vela",
        label: "Tanya VELA",
        hint: "Asisten AI riset & penjelasan akademik dataset/pustaka (Ctrl+J)",
        icon: <Sparkles size={15} strokeWidth={1.7} />,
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
        icon: <Search size={15} strokeWidth={1.7} />,
      },
      {
        to: "/dataset",
        label: "Dataset",
        hint: "Kamus data, pratinjau tabel, pembersihan, dan riwayat versi",
        icon: <Database size={15} strokeWidth={1.7} />,
        needsDataset: true,
      },
      {
        to: "/analisis",
        label: "Analisis",
        hint: "Kesehatan data, profil distribusi, korelasi, dan uji statistik",
        icon: <BarChart2 size={15} strokeWidth={1.7} />,
        needsDataset: true,
      },
      {
        to: "/ml",
        label: "ML Intelligence",
        hint: "Deteksi tugas, rekomendasi algoritma, dan evaluasi model",
        icon: <Cpu size={15} strokeWidth={1.7} />,
        needsDataset: true,
      },
      {
        to: "/vision",
        label: "Vision",
        hint: "Audit kesiapan dataset citra, video, atau arsip ZIP",
        icon: <Eye size={15} strokeWidth={1.7} />,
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
        icon: <BookOpen size={15} strokeWidth={1.7} />,
      },
      {
        to: "/riset/gap",
        label: "Research Gap",
        hint: "Petakan celah penelitian dari kumpulan literatur",
        icon: <Compass size={15} strokeWidth={1.7} />,
      },
      {
        to: "/laporan",
        label: "Laporan",
        hint: "Susun laporan riset A4 siap cetak PDF atau ekspor HTML",
        icon: <FileText size={15} strokeWidth={1.7} />,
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
        icon: <Code2 size={15} strokeWidth={1.7} />,
      },
      {
        to: "/node-editor",
        label: "Node Editor",
        hint: "Rancang arsitektur pipeline ML berbasis visual node",
        icon: <Network size={15} strokeWidth={1.7} />,
      },
    ],
  },
];

const FOOTER_ITEMS: NavItem[] = [
  {
    to: "/",
    label: "Beranda Profil",
    hint: "Kembali ke website profiling, showcase fitur, dan tim VELA",
    icon: <Globe size={15} strokeWidth={1.7} />,
  },
  {
    to: "/pengaturan",
    label: "Pengaturan",
    hint: "Aksesibilitas Hover TTS, skala tampilan 70%–150%, dan tema",
    icon: <Settings size={15} strokeWidth={1.7} />,
  },
  {
    to: "/tentang",
    label: "Tentang VELA",
    hint: "Filosofi VELA, glosarium istilah riset, dan penyimpanan lokal",
    icon: <Info size={15} strokeWidth={1.7} />,
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/** Sidebar Dual-Compass VELA — 3-tier tinted rail (256px expanded / 68px collapsed + mobile drawer) */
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
    if (to === "/workspace") return location.pathname === "/workspace";
    if (to === "/workspace") return location.pathname === "/workspace";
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

    const activeSurface =
      compass === "literatur"
        ? "bg-surface text-fg font-semibold border border-literatur-border/80"
        : compass === "empiris"
          ? "bg-surface text-fg font-semibold border border-empiris-border/80"
          : "bg-surface text-fg font-semibold border border-line";

    const activeDotColor =
      compass === "literatur"
        ? "bg-literatur-vivid"
        : compass === "empiris"
          ? "bg-empiris-vivid"
          : "bg-line-strong";

    const activeIconClass =
      compass === "literatur"
        ? "text-literatur"
        : compass === "empiris"
          ? "text-empiris"
          : "text-fg";

    const linkEl = (
      <NavLink
        to={item.to}
        end={item.to === "/" || item.to === "/workspace"}
        onClick={() => isMobile && onCloseMobile()}
        className={[
          "relative flex items-center gap-2.5 py-[7px] text-[13px] transition-[background-color,color,border-color,box-shadow] duration-[130ms] ease-out group",
          expanded ? "px-2.5" : "justify-center px-2",
          isActive
            ? activeSurface
            : "border border-transparent text-fg-2 [@media(hover:hover)]:hover:bg-subtle/80 [@media(hover:hover)]:hover:text-fg",
        ].join(" ")}
        style={{
          borderRadius: "var(--radius-sm)",
          boxShadow: isActive ? "var(--card-shadow)" : undefined,
        }}
      >
        {isActive && expanded && (
          <span
            aria-hidden
            className={`absolute left-1 top-1/2 -translate-y-1/2 w-[3px] h-3.5 rounded-full ${activeDotColor}`}
          />
        )}
        <span
          className={[
            "shrink-0 transition-colors duration-[120ms]",
            expanded && isActive ? "ml-1" : "",
            isActive
              ? activeIconClass
              : "text-muted [@media(hover:hover)]:group-hover:text-fg",
          ].join(" ")}
        >
          {item.icon}
        </span>
        {expanded && (
          <>
            <span className="truncate">{item.label}</span>
            {countLabel ? (
              <span
                className={[
                  "ml-auto text-[10.5px] font-semibold tabular-nums px-1.5 py-[2px] leading-none shrink-0 border",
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
          <Tooltip.Root delayDuration={120}>
            <Tooltip.Trigger asChild>{linkEl}</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                side="right"
                sideOffset={10}
                className="z-50 max-w-[230px] bg-surface border border-line px-3 py-2 text-left vela-popover-content"
                style={{
                  borderRadius: "var(--radius-sm)",
                  boxShadow: "var(--popover-shadow)",
                }}
              >
                <p className="text-xs font-semibold text-fg">
                  {item.label}
                  {item.needsDataset && !hasDataset ? " (butuh dataset)" : ""}
                </p>
                <p className="text-[11.5px] text-muted mt-0.5 leading-snug">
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
              to="/workspace"
              onClick={() => isMobile && onCloseMobile()}
              className="flex items-center gap-2.5 min-w-0 group"
            >
              <div
                className="w-8 h-8 flex items-center justify-center bg-surface border border-line shrink-0 transition-transform duration-150 group-hover:scale-[1.03]"
                style={{
                  borderRadius: "var(--radius-sm)",
                  boxShadow: "var(--card-shadow)",
                }}
              >
                <img
                  src="/vela-mark.png"
                  alt="Logo VELA"
                  className="w-5 h-5 object-contain"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14.5px] font-extrabold text-fg tracking-[0.07em] leading-none font-display">
                    VELA
                  </span>
                  <span className="inline-flex items-center gap-0.5" aria-hidden>
                    <span className="w-1.5 h-1.5 rounded-full bg-empiris-vivid" />
                    <span className="w-1.5 h-1.5 rounded-full bg-literatur-vivid" />
                  </span>
                </div>
                <span className="text-[10.5px] text-muted truncate leading-tight mt-0.5">
                  Research Observatory
                </span>
              </div>
            </NavLink>
          ) : (
            <NavLink
              to="/workspace"
              className="mx-auto w-8 h-8 flex items-center justify-center bg-surface border border-line"
              style={{
                borderRadius: "var(--radius-sm)",
                boxShadow: "var(--card-shadow)",
              }}
              title="VELA — Overview Workspace"
            >
              <img
                src="/vela-mark.png"
                alt="Logo VELA"
                className="w-5 h-5 object-contain"
              />
            </NavLink>
          )}

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="vela-pressable text-muted hover:text-fg hover:bg-subtle p-1.5 ml-auto cursor-pointer"
              style={{ borderRadius: "var(--radius-xs)" }}
              aria-label="Tutup menu"
            >
              <X size={16} strokeWidth={1.6} />
            </button>
          ) : (
            expanded && (
              <button
                type="button"
                onClick={toggle}
                className="vela-pressable text-muted hover:text-fg hover:bg-subtle p-1.5 ml-auto cursor-pointer"
                style={{ borderRadius: "var(--radius-xs)" }}
                aria-label="Ciutkan sidebar"
                title="Ciutkan sidebar"
              >
                <PanelLeftClose size={15} strokeWidth={1.6} />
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
              className="vela-pressable w-full flex items-center justify-center py-1.5 text-muted hover:text-fg hover:bg-subtle cursor-pointer"
              style={{ borderRadius: "var(--radius-xs)" }}
              aria-label="Perluas sidebar"
              title="Perluas sidebar"
            >
              <PanelLeftOpen size={15} strokeWidth={1.6} />
            </button>
          </div>
        )}

        {/* Kartu Konteks Dataset Aktif */}
        {expanded && (
          <div className="px-3 pt-3.5 pb-1">
            {analysis ? (
              <button
                type="button"
                onClick={() => {
                  navigate("/dataset");
                  if (isMobile) onCloseMobile();
                }}
                className="vela-pressable w-full text-left p-2.5 bg-surface hover:border-empiris-border border border-line cursor-pointer group"
                style={{
                  borderRadius: "var(--radius-sm)",
                  boxShadow: "var(--card-shadow)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-empiris">
                    <FileSpreadsheet size={12} strokeWidth={1.8} />
                    Dataset aktif
                  </span>
                  <span className="inline-flex items-center gap-1">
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
                    <ChevronRight
                      size={12}
                      className="text-muted group-hover:text-fg group-hover:translate-x-0.5 transition-transform duration-150"
                    />
                  </span>
                </div>
                <p className="text-[12.5px] font-semibold text-fg truncate mt-1.5">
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
                  navigate("/workspace");
                  if (isMobile) onCloseMobile();
                }}
                className="vela-pressable w-full text-left px-3 py-2.5 bg-surface/80 hover:bg-empiris-bg/60 border border-dashed border-line hover:border-empiris-border cursor-pointer group"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-fg-2 group-hover:text-empiris">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Upload size={13} strokeWidth={1.7} className="shrink-0" />
                    <span className="truncate">Muat dataset CSV…</span>
                  </span>
                  <ChevronRight
                    size={12}
                    className="text-muted group-hover:text-empiris shrink-0"
                  />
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
                  <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted px-2.5 mb-1.5">
                    {dotClass && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotClass}`}
                        aria-hidden
                      />
                    )}
                    {group.label}
                  </p>
                ) : (
                  <div className="h-px bg-line mx-2 mb-2" aria-hidden />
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

        {/* Footer items: Pengaturan & Tentang VELA */}
        <div className="p-2.5 border-t border-line shrink-0">
          <ul className="flex flex-col gap-0.5">
            {FOOTER_ITEMS.map((item) =>
              renderLink(item, "neutral", expanded, isMobile)
            )}
          </ul>
        </div>
      </div>
    );
  };

  return (
    <Tooltip.Provider delayDuration={120} skipDelayDuration={250}>
      {/* Desktop sidebar >= 1024px */}
      <aside
        data-tour="sidebar"
        className="hidden lg:flex flex-col bg-rail border-r border-line h-screen sticky top-0 shrink-0 transition-[width] duration-[200ms] ease-out print:hidden"
        style={{ width: collapsed ? 68 : 256 }}
      >
        {navContent(false)}
      </aside>

      {/* Drawer untuk tablet & mobile < 1024px */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-inverse/40 backdrop-blur-[2px] vela-dialog-overlay"
            onClick={onCloseMobile}
            aria-hidden
          />
          <aside
            className="fixed inset-y-0 left-0 w-[272px] max-w-[85vw] bg-rail border-r border-line z-10 vela-drawer-left"
            style={{ boxShadow: "var(--popover-shadow)" }}
          >
            {navContent(true)}
          </aside>
        </div>
      )}
    </Tooltip.Provider>
  );
}
