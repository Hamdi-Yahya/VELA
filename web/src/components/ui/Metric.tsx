import type { ReactNode } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Info } from "lucide-react";

export interface MetricDelta {
  label: string;
  positive?: boolean;
  neutral?: boolean;
}

interface MetricProps {
  value: string | number;
  label: ReactNode;
  sub?: string;
  tooltip?: string;
  delta?: MetricDelta;
  icon?: ReactNode;
}

/** Tampilan metrik monokrom sesuai design.md §4.2 (28/32 font-semibold tabular-nums) */
export default function Metric({
  value,
  label,
  sub,
  tooltip,
  delta,
  icon,
}: MetricProps) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {icon && <span className="text-muted shrink-0">{icon}</span>}
          <span className="text-xs font-medium text-muted uppercase tracking-[0.04em] truncate">
            {label}
          </span>
        </div>
        {tooltip && (
          <Tooltip.Provider delayDuration={180}>
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  className="text-muted hover:text-fg transition-colors duration-[120ms] ease-out shrink-0 cursor-help"
                  aria-label="Penjelasan metrik"
                >
                  <Info size={13} strokeWidth={1.5} />
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="top"
                  sideOffset={6}
                  className="z-50 max-w-[230px] bg-surface border border-line px-3 py-2 text-xs text-fg-2 leading-relaxed dora-panel-enter"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    boxShadow: "var(--popover-shadow)",
                  }}
                >
                  {tooltip}
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
        )}
      </div>

      <div className="flex items-baseline flex-wrap gap-2">
        <p className="text-[26px] sm:text-[28px] leading-8 font-semibold tabular-nums text-fg tracking-tight">
          {value}
        </p>

        {delta && (
          <span
            className="inline-flex items-center text-[11px] font-medium tabular-nums px-1.5 py-0.5 bg-subtle border border-line text-fg-2"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {delta.label}
          </span>
        )}
      </div>

      {sub && <p className="text-[13px] text-muted leading-snug truncate">{sub}</p>}
    </div>
  );
}
