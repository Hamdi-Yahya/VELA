import type { ReactNode } from "react";

export type CompassKind = "empiris" | "literatur" | "neutral";

interface PageHeaderProps {
  overline?: string;
  compass?: CompassKind;
  title: string;
  lead?: string;
  meta?: string;
  actions?: ReactNode;
}

/** Header halaman VELA dengan penanda kompas riset (Empiris Cyan / Literatur Coral) */
export default function PageHeader({
  overline,
  compass,
  title,
  lead,
  meta,
  actions,
}: PageHeaderProps) {
  const autoCompass: CompassKind =
    compass ??
    (overline
      ? /riset|pustaka|literatur|laporan|gap|jurnal/i.test(overline)
        ? "literatur"
        : /data|analisis|model|ml|vision|alat|studio|editor/i.test(overline)
          ? "empiris"
          : "neutral"
      : "neutral");

  const dotColor =
    autoCompass === "empiris"
      ? "bg-empiris-vivid"
      : autoCompass === "literatur"
        ? "bg-literatur-vivid"
        : "bg-muted";

  const pillStyle =
    autoCompass === "empiris"
      ? "text-empiris bg-empiris-bg border-empiris-border"
      : autoCompass === "literatur"
        ? "text-literatur bg-literatur-bg border-literatur-border"
        : "text-muted bg-subtle border-line";

  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 mb-7 border-b border-line">
      <div className="flex flex-col gap-2 min-w-0">
        {overline && (
          <div>
            <span
              className={[
                "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.05em] border",
                pillStyle,
              ].join(" ")}
              style={{ borderRadius: 999 }}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden />
              {overline}
            </span>
          </div>
        )}
        <h1 className="text-[25px] sm:text-[30px] leading-[1.22] font-bold font-display text-fg tracking-tight break-words">
          {title}
        </h1>
        {lead && (
          <p className="text-[14.5px] leading-relaxed text-fg-2 max-w-2xl">
            {lead}
          </p>
        )}
        {meta && (
          <p className="text-xs text-muted mt-0.5 tabular-nums font-medium">
            {meta}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          {actions}
        </div>
      )}
    </div>
  );
}
