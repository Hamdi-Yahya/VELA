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

  const pillStyle =
    autoCompass === "empiris"
      ? "text-empiris bg-empiris-bg border-empiris-border"
      : autoCompass === "literatur"
        ? "text-literatur bg-literatur-bg border-literatur-border"
        : "text-fg-2 bg-surface border-line";

  return (
    <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 mb-7 border-b border-line">
      <div className="flex flex-col gap-2.5 min-w-0">
        {overline && (
          <div>
            <span
              className={[
                "inline-flex items-center gap-1.5 px-2.5 py-[3px] text-[11px] font-semibold uppercase tracking-[0.06em] border",
                pillStyle,
              ].join(" ")}
              style={{ borderRadius: 999 }}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden />
              {overline}
            </span>
          </div>
        )}
        <h1 className="vela-display text-[26px] sm:text-[32px] leading-[1.16] font-bold text-fg break-words">
          {title}
        </h1>
        {lead && (
          <p className="text-[14.5px] leading-[1.6] text-fg-2 max-w-[66ch]">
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
