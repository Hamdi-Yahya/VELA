import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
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

type NavItem = {
  to: string;
  label: string;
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
      { to: "/", label: "Overview", icon: <LayoutDashboard size={16} strokeWidth={1.5} /> },
    ],
  },
  {
    label: "Data",
    items: [
      { to: "/cari-dataset", label: "Cari Dataset", icon: <Search size={16} strokeWidth={1.5} /> },
      { to: "/dataset", label: "Dataset", icon: <Database size={16} strokeWidth={1.5} />, needsDataset: true },
      { to: "/analisis", label: "Analisis", icon: <BarChart2 size={16} strokeWidth={1.5} />, needsDataset: true },
    ],
  },
  {
    label: "Model",
    items: [
      { to: "/ml", label: "ML Intelligence", icon: <Cpu size={16} strokeWidth={1.5} />, needsDataset: true },
    ],
  },
  {
    label: "Riset",
    items: [
      { to: "/riset", label: "Pustaka", icon: <BookOpen size={16} strokeWidth={1.5} /> },
      { to: "/riset/gap", label: "Research Gap", icon: <Compass size={16} strokeWidth={1.5} /> },
      { to: "/laporan", label: "Laporan", icon: <FileText size={16} strokeWidth={1.5} />, needsDataset: true },
    ],
  },
  {
    label: "Alat",
    items: [
      { to: "/vision", label: "Vision", icon: <Eye size={16} strokeWidth={1.5} /> },
      { to: "/editor", label: "Editor Analisis", icon: <Code2 size={16} strokeWidth={1.5} /> },
      { to: "/node-editor", label: "Node Editor", icon: <Network size={16} strokeWidth={1.5} /> },
    ],
  },
  {
    label: "Lainnya",
    items: [
      { to: "/tentang", label: "Tentang", icon: <Info size={16} strokeWidth={1.5} /> },
    ],
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/** Sidebar navigasi utama dengan mode ciut dan drawer mobile */
export default function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const hasDataset = !!useDatasetStore((s) => s.analysis);
  const location = useLocation();

  const navContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 h-14 border-b border-line shrink-0">
        {(isMobile || !collapsed) && (
          <div className="flex items-center gap-2 min-w-0">
            <img src="/dora-mark.png" alt="Logo DORA" className="w-5 h-5 object-contain shrink-0" />
            <span className="text-sm font-semibold text-fg tracking-tight truncate">
              DORA
            </span>
          </div>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="text-muted hover:text-fg transition-colors p-1 ml-auto cursor-pointer"
            style={{ borderRadius: "var(--radius-sm)" }}
            aria-label="Tutup menu"
          >
            <X size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggle}
            className="text-muted hover:text-fg transition-colors p-1 ml-auto cursor-pointer"
            style={{ borderRadius: "var(--radius-sm)" }}
            aria-label={collapsed ? "Buka sidebar" : "Tutup sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        )}
      </div>

      <nav className="flex flex-col gap-5 py-5 px-3 flex-1 overflow-y-auto" aria-label="Navigasi utama">
        {GROUPS.map((group) => (
          <div key={group.label}>
            {(isMobile || !collapsed) && (
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted px-2.5 mb-1.5">
                {group.label}
              </p>
            )}
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const isActive =
                  item.to === "/"
                    ? location.pathname === "/"
                    : item.to === "/riset"
                      ? location.pathname === "/riset" && !location.search.includes("tab=gap")
                      : item.to === "/riset/gap"
                        ? location.pathname === "/riset" && location.search.includes("tab=gap")
                        : location.pathname.startsWith(item.to);

                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === "/"}
                      onClick={() => isMobile && onCloseMobile()}
                      className={[
                        "flex items-center gap-2.5 px-2.5 py-2 text-[13px] transition-colors",
                        "focus-visible:outline-2 focus-visible:outline-line-strong",
                        isActive
                          ? "bg-subtle text-fg font-semibold border-l-2 border-line-strong pl-2"
                          : "text-fg-2 hover:bg-subtle hover:text-fg",
                      ].join(" ")}
                      style={{ borderRadius: "var(--radius-sm)" }}
                      title={!isMobile && collapsed ? item.label : undefined}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      {(isMobile || !collapsed) && (
                        <span className="truncate">{item.label}</span>
                      )}
                      {(isMobile || !collapsed) && item.needsDataset && !hasDataset && (
                        <span
                          className="ml-auto w-1.5 h-1.5 rounded-full bg-muted/60 shrink-0"
                          title="Membutuhkan dataset aktif"
                          aria-hidden
                        />
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      <aside
        className="hidden md:flex flex-col bg-surface border-r border-line h-screen sticky top-0 shrink-0 print:hidden"
        style={{ width: collapsed ? 64 : 236 }}
      >
        {navContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden print:hidden">
          <div
            className="fixed inset-0 bg-inverse/40"
            onClick={onCloseMobile}
            aria-hidden
          />
          <aside className="fixed inset-y-0 left-0 w-64 bg-surface border-r border-line z-10">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
