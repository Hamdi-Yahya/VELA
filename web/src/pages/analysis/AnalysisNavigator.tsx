import type { ReactNode } from "react";
import {
  ShieldAlert,
  Table2,
  BarChart3,
  FlaskConical,
} from "lucide-react";

export const VALID_TABS = [
  "diagnosis",
  "statistik",
  "visualisasi",
  "distribusi",
  "kosong",
  "outlier",
  "duplikat",
  "korelasi",
  "inferensial",
  "fingerprint",
] as const;

export type TabKey = (typeof VALID_TABS)[number];
export type PillarKey = "health" | "profile" | "visual" | "inferential";

export interface SubTabMeta {
  key: TabKey;
  label: string;
  badge?: string | number;
}

export interface PillarMeta {
  id: PillarKey;
  title: string;
  subtitle: string;
  icon: ReactNode;
  badge?: string | number;
  tabs: SubTabMeta[];
}

export function resolvePillar(tab: TabKey): PillarKey {
  if (
    tab === "diagnosis" ||
    tab === "kosong" ||
    tab === "duplikat" ||
    tab === "outlier"
  ) {
    return "health";
  }
  if (tab === "statistik" || tab === "distribusi" || tab === "fingerprint") {
    return "profile";
  }
  if (tab === "visualisasi" || tab === "korelasi") {
    return "visual";
  }
  return "inferential";
}

interface AnalysisNavigatorProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  counts: {
    qualityFindings: number;
    missingCols: number;
    duplicateRows: number;
    outlierCols: number;
    totalCols: number;
  };
}

/** Navigasi 2 tingkat halaman Analisis VELA: 4 Pilar Utama + Segmented Sub-Tab */
export default function AnalysisNavigator({
  activeTab,
  onSelectTab,
  counts,
}: AnalysisNavigatorProps) {
  const pillars: PillarMeta[] = [
    {
      id: "health",
      title: "Kesehatan Data",
      subtitle: "Diagnosis, kosong, duplikat, outlier",
      icon: <ShieldAlert size={16} strokeWidth={1.7} />,
      badge: counts.qualityFindings > 0 ? counts.qualityFindings : undefined,
      tabs: [
        {
          key: "diagnosis",
          label: "Diagnosis 4 Pilar",
          badge: counts.qualityFindings,
        },
        {
          key: "kosong",
          label: "Nilai Kosong",
          badge: counts.missingCols > 0 ? counts.missingCols : undefined,
        },
        {
          key: "duplikat",
          label: "Duplikat",
          badge: counts.duplicateRows > 0 ? counts.duplicateRows : undefined,
        },
        {
          key: "outlier",
          label: "Outlier",
          badge: counts.outlierCols > 0 ? counts.outlierCols : undefined,
        },
      ],
    },
    {
      id: "profile",
      title: "Profil & Sebaran",
      subtitle: "Statistik deskriptif & fingerprint",
      icon: <Table2 size={16} strokeWidth={1.7} />,
      badge: counts.totalCols,
      tabs: [
        { key: "statistik", label: "Statistik Deskriptif" },
        { key: "distribusi", label: "Sebaran Nilai" },
        { key: "fingerprint", label: "Fingerprint & Target" },
      ],
    },
    {
      id: "visual",
      title: "Visualisasi & Relasi",
      subtitle: "10 jenis grafik & matriks korelasi",
      icon: <BarChart3 size={16} strokeWidth={1.7} />,
      tabs: [
        { key: "visualisasi", label: "Eksplorasi Grafik" },
        { key: "korelasi", label: "Korelasi & Asosiasi" },
      ],
    },
    {
      id: "inferential",
      title: "Uji Hipotesis",
      subtitle: "16 uji inferensial & audit asumsi",
      icon: <FlaskConical size={16} strokeWidth={1.7} />,
      tabs: [{ key: "inferensial", label: "Uji Inferensial" }],
    },
  ];

  const activePillarId = resolvePillar(activeTab);
  const currentPillar =
    pillars.find((p) => p.id === activePillarId) ?? pillars[0];

  return (
    <div className="space-y-4">
      {/* Baris 1: 4 Kartu Pilar Utama */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        role="tablist"
        aria-label="Pilar analisis data"
      >
        {pillars.map((pillar) => {
          const isActive = pillar.id === activePillarId;
          return (
            <button
              key={pillar.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                if (!isActive) {
                  onSelectTab(pillar.tabs[0].key);
                }
              }}
              className={[
                "relative overflow-hidden vela-pressable text-left p-3.5 border cursor-pointer flex items-start justify-between gap-2.5",
                isActive
                  ? "bg-surface border-empiris-border text-fg"
                  : "bg-surface/75 border-line [@media(hover:hover)]:hover:bg-surface [@media(hover:hover)]:hover:border-fg/25 text-fg-2 [@media(hover:hover)]:hover:text-fg",
              ].join(" ")}
              style={{
                borderRadius: "var(--radius-md)",
                boxShadow: isActive ? "var(--card-shadow)" : undefined,
              }}
            >
              {isActive && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-empiris-vivid"
                />
              )}
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className={[
                    "p-2 shrink-0 border transition-colors duration-[140ms]",
                    isActive
                      ? "bg-empiris-bg text-empiris border-empiris-border"
                      : "bg-subtle text-muted border-line",
                  ].join(" ")}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  {pillar.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-fg truncate">
                    {pillar.title}
                  </p>
                  <p className="text-[11px] text-muted truncate mt-0.5">
                    {pillar.subtitle}
                  </p>
                </div>
              </div>

              {pillar.badge !== undefined && (
                <span
                  className={[
                    "text-[10.5px] font-semibold tabular-nums px-1.5 py-[2px] leading-none shrink-0 border",
                    isActive
                      ? "bg-empiris-bg text-empiris border-empiris-border"
                      : "bg-subtle text-muted border-line",
                  ].join(" ")}
                  style={{ borderRadius: 999 }}
                >
                  {pillar.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Baris 2: Segmented Pill Sub-Tab */}
      {currentPillar.tabs.length > 1 && (
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-subtle border border-line w-full sm:w-auto"
          style={{ borderRadius: "var(--radius-sm)" }}
          role="tablist"
          aria-label={`Sub-menu ${currentPillar.title}`}
        >
          {currentPillar.tabs.map((sub) => {
            const subActive = sub.key === activeTab;
            return (
              <button
                key={sub.key}
                type="button"
                role="tab"
                aria-selected={subActive}
                onClick={() => onSelectTab(sub.key)}
                className={[
                  "vela-pressable inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer",
                  subActive
                    ? "bg-surface text-fg font-semibold border border-line"
                    : "text-fg-2 hover:text-fg border border-transparent",
                ].join(" ")}
                style={{
                  borderRadius: "calc(var(--radius-sm) - 2px)",
                  boxShadow: subActive ? "var(--card-shadow)" : undefined,
                }}
              >
                <span>{sub.label}</span>
                {sub.badge !== undefined && (
                  <span
                    className={[
                      "text-[10.5px] tabular-nums px-1.5 py-[2px] leading-none",
                      subActive
                        ? "bg-empiris-bg text-empiris font-semibold"
                        : "bg-surface/80 text-muted",
                    ].join(" ")}
                    style={{ borderRadius: 999 }}
                  >
                    {sub.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
