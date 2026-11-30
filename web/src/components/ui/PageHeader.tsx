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

/** Header halaman VELA — tipografi display dengan negative tracking presisi & penanda kompas */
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

  return (
    <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 mb-6 border-b border-line-subtle">
      <div className="flex flex-col gap-1.5 min-w-0">
        {overline && (
          <div className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
            <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden />
            <span>{overline}</span>
          </div>
        )}
        <h1 className="vela-display text-[28px] sm:text-[34px] leading-[1.12] font-bold text-fg break-words">
          {title}
        </h1>
        {lead && (
          <p className="text-[13.5px] leading-[1.55] text-muted max-w-[68ch] mt-0.5">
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
    </header>
  );
}
