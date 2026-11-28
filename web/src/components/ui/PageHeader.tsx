import type { ReactNode } from "react";

interface PageHeaderProps {
  overline?: string;
  title: string;
  lead?: string;
  meta?: string;
  actions?: ReactNode;
}

/** Header halaman modern studio — hierarki tipografi tajam dengan overline aksen */
export default function PageHeader({
  overline,
  title,
  lead,
  meta,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 mb-7 border-b border-line">
      <div className="flex flex-col gap-2 min-w-0">
        {overline && (
          <div className="inline-flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden />
            <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
              {overline}
            </p>
          </div>
        )}
        <h1 className="text-2xl sm:text-[30px] leading-[1.18] font-bold text-fg tracking-tight break-words">
          {title}
        </h1>
        {lead && (
          <p className="text-sm sm:text-[15px] text-fg-2 max-w-2xl leading-relaxed">
            {lead}
          </p>
        )}
        {meta && (
          <p className="text-xs text-muted mt-0.5 tabular-nums flex flex-wrap items-center gap-1.5">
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
