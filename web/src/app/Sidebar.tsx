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
    label: "Ruang Kerja",
    compass: "neutral",
    items: [
      {
        to: "/workspace",
        label: "Overview",
        hint: "Peta kondisi riset, unggah data, dan langkah berikutnya",
        icon: <LayoutDashboard size={15} strokeWidth={1.7} />,
      },
    ],
  },
  {
    label: "Eksplorasi Empiris",
    compass: "empiris",
    items: [
      {
        to: "/cari-dataset",
        label: "Dataset Search",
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
        label: "Analysis",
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
        label: "Vision Intelligence",
        hint: "Audit kesiapan dataset citra, video, atau arsip ZIP",
        icon: <Eye size={15} strokeWidth={1.7} />,
      },
    ],
  },
  {
    label: "Riset & Publikasi",
    compass: "literatur",
    items: [
      {
        to: "/riset",
        label: "Academic Research",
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
        label: "Research Report",
        hint: "Susun laporan riset A4 siap cetak PDF atau ekspor HTML",
        icon: <FileText size={15} strokeWidth={1.7} />,
        needsDataset: true,
      },
    ],
  },
  {
    label: "Alat Tambahan",
    compass: "empiris",
    items: [
      {
        to: "/editor",
        label: "Editor Analysis",
        hint: "Notebook Python interaktif (Pyodide) langsung di browser",
        icon: <Code2 size={15} strokeWidth={1.7} />,
      },
      {
        to: "/tanya-vela",
        label: "Tanya VELA",
        hint: "Asisten AI riset & penjelasan akademik dataset/pustaka (Ctrl+J)",
        icon: <Sparkles size={15} strokeWidth={1.7} />,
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
    label: "Tentang & Bantuan",
    hint: "Panduan alur kerja, filosofi VELA, glosarium istilah, dan kredit",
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
        ? "bg-[#2a2520] text-[#fffcf7] font-semibold"
        : compass === "empiris"
          ? "bg-[#2a2520] text-[#fffcf7] font-semibold"
          : "bg-[#2a2520] text-[#fffcf7] font-semibold";

    const activeDotColor =
      compass === "literatur"
        ? "bg-[#ea580c]"
        : compass === "empiris"
          ? "bg-[#fffcf7]"
          : "bg-[#fffcf7]";

    const activeIconClass =
      compass === "literatur"
        ? "text-[#ea580c]"
        : compass === "empiris"
          ? "text-[#fffcf7]"
          : "text-[#fffcf7]";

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
            : "border border-transparent text-[#80766d] hover:bg-[rgba(255,252,247,0.07)] hover:text-[#fffcf7]",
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
              : "text-[#80766d] group-hover:text-[#fffcf7]",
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
                className="z-50 max-w-[230px] bg-[#2a2520] border border-[rgba(255,252,247,0.12)] px-3 py-2 text-left vela-popover-content"
                style={{
                  borderRadius: "var(--radius-sm)",
                  boxShadow: "var(--popover-shadow)",
                }}
              >
                <p className="text-xs font-semibold text-[#fffcf7]">
                  {item.label}
                  {item.needsDataset && !hasDataset ? " (butuh dataset)" : ""}
                </p>
                <p className="text-[11.5px] text-[#80766d] mt-0.5 leading-snug">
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
        <div className="flex items-center justify-between px-3.5 h-14 border-b border-[rgba(255,252,247,0.09)] shrink-0">
          {expanded ? (
            <NavLink
              to="/workspace"
              onClick={() => isMobile && onCloseMobile()}
              className="flex items-center gap-2.5 min-w-0 group"
            >
              <div
                className="w-9 h-9 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-[1.03]"
                style={{
                  borderRadius: "var(--radius-sm)",
                  background: "#0e0c0b",
                }}
              >
                <img
                  src="/vela-mark.png"
                  alt="Logo VELA"
                  className="w-5 h-5 object-contain"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[14.5px] font-extrabold text-[#fffcf7] tracking-[0.07em] leading-none font-display">
                  VELA
                </span>
                <span className="text-[10.5px] text-[#93877d] truncate leading-tight mt-0.5">
                  Visual Exploration &amp; Literature Assistant
                </span>
              </div>
            </NavLink>
          ) : (
            <NavLink
              to="/workspace"
              className="mx-auto w-9 h-9 flex items-center justify-center"
              style={{
                borderRadius: "var(--radius-sm)",
                background: "#0e0c0b",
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
              className="vela-pressable text-[#80766d] hover:text-[#fffcf7] hover:bg-[rgba(255,252,247,0.07)] p-1.5 ml-auto cursor-pointer"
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
                className="vela-pressable text-[#80766d] hover:text-[#fffcf7] hover:bg-[rgba(255,252,247,0.07)] p-1.5 ml-auto cursor-pointer"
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
              className="vela-pressable w-full flex items-center justify-center py-1.5 text-[#80766d] hover:text-[#fffcf7] hover:bg-[rgba(255,252,247,0.07)] cursor-pointer"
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
                className="vela-pressable w-full text-left p-2.5 hover:border-[rgba(255,252,247,0.18)] border border-[rgba(255,252,247,0.09)] cursor-pointer group"
                style={{
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(255,252,247,0.05)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#ea580c]">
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
                      className="text-[#80766d] group-hover:text-[#fffcf7] group-hover:translate-x-0.5 transition-transform duration-150"
                    />
                  </span>
                </div>
                <p className="text-[12.5px] font-semibold text-[#fffcf7] truncate mt-1.5">
                  {analysis.filename}
                </p>
                <p className="text-[11px] text-[#80766d] tabular-nums mt-0.5">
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
                className="vela-pressable w-full text-left px-3 py-2.5 hover:border-[rgba(255,252,247,0.18)] border border-dashed border-[rgba(255,252,247,0.09)] hover:bg-[rgba(255,252,247,0.05)] cursor-pointer group"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#80766d] group-hover:text-[#fffcf7]">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Upload size={13} strokeWidth={1.7} className="shrink-0" />
                    <span className="truncate">Muat dataset CSV…</span>
                  </span>
                  <ChevronRight
                    size={12}
                    className="text-[#80766d] group-hover:text-[#fffcf7] shrink-0"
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
                ? "bg-[#fffcf7]"
                : group.compass === "literatur"
                  ? "bg-[#ea580c]"
                  : null;

            return (
              <div key={group.label}>
                {expanded ? (
                  <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#93877d] px-2.5 mb-1.5">
                    {dotClass && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotClass}`}
                        aria-hidden
                      />
                    )}
                    {group.label}
                  </p>
                ) : (
                  <div className="h-px bg-[rgba(255,252,247,0.09)] mx-2 mb-2" aria-hidden />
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

        {/* Footer items: Bantuan, Pengaturan, Tentang */}
        <div className="p-2.5 border-t border-[rgba(255,252,247,0.09)] shrink-0">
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
        className="hidden lg:flex flex-col border-r border-[rgba(255,252,247,0.09)] h-[100dvh] sticky top-0 shrink-0 transition-[width] duration-[200ms] ease-out print:hidden"
        style={{ width: collapsed ? 68 : 256, background: "#1c1814" }}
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
            className="fixed inset-y-0 left-0 w-[272px] max-w-[85vw] border-r border-[rgba(255,252,247,0.09)] z-10 vela-drawer-left"
            style={{ background: "#1c1814", boxShadow: "var(--popover-shadow)" }}
          >
            {navContent(true)}
          </aside>
        </div>
      )}
    </Tooltip.Provider>
  );
}
