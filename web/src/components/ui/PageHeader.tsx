import type { ReactNode } from "react";

interface PageHeaderProps {
  overline?: string;
  title: string;
  lead?: string;
  meta?: string;
  actions?: ReactNode;
}

/** Header halaman sesuai design.md §4.2 & §6.3 */
export default function PageHeader({
  overline,
  title,
  lead,
  meta,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 mb-8 border-b border-line">
      <div className="flex flex-col gap-1.5 min-w-0">
        {overline && (
          <p className="text-xs font-medium uppercase tracking-[0.04em] text-muted">
            {overline}
          </p>
        )}
        <h1 className="text-[26px] sm:text-[32px] leading-[1.25] font-semibold font-display text-fg tracking-tight break-words">
          {title}
        </h1>
        {lead && (
          <p className="text-[15px] leading-6 text-fg-2 max-w-2xl">{lead}</p>
        )}
        {meta && <p className="text-[13px] text-muted mt-0.5 tabular-nums">{meta}</p>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          {actions}
        </div>
      )}
    </div>
  );
}
