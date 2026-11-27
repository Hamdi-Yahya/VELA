import type { ReactNode } from "react";

interface PageHeaderProps {
  overline?: string;
  title: string;
  lead?: string;
  meta?: string;
  actions?: ReactNode;
}

/** Header halaman: overline / judul / lead / meta / actions — align kiri */
export default function PageHeader({ overline, title, lead, meta, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 mb-7 border-b border-line">
      <div className="flex flex-col gap-1.5 min-w-0">
        {overline && (
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
            {overline}
          </p>
        )}
        <h1 className="text-2xl sm:text-[28px] leading-tight font-semibold text-fg tracking-tight">
          {title}
        </h1>
        {lead && <p className="text-sm text-fg-2 max-w-2xl leading-relaxed">{lead}</p>}
        {meta && <p className="text-xs text-muted mt-0.5 tabular-nums">{meta}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
