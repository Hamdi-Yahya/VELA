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

/** Tampilan metrik optik VELA (tabular-nums, delta terkalibrasi, origin-aware tooltip) */
export default function Metric({
  value,
  label,
  sub,
  tooltip,
  delta,
  icon,
}: MetricProps) {
  const deltaTone = delta
    ? delta.positive
      ? "bg-good-bg text-good border-good/25"
      : delta.positive === false
        ? "bg-critical-bg text-critical border-critical/25"
        : "bg-subtle text-fg-2 border-line"
    : "";

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {icon && <span className="text-muted shrink-0">{icon}</span>}
          <span className="text-[11px] font-semibold text-muted uppercase tracking-[0.06em] truncate">
            {label}
          </span>
        </div>
        {tooltip && (
          <Tooltip.Provider delayDuration={150}>
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  className="text-muted hover:text-fg transition-colors duration-[120ms] ease-out shrink-0 cursor-help"
                  aria-label="Penjelasan metrik"
                >
                  <Info size={13} strokeWidth={1.6} />
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="top"
                  sideOffset={6}
                  className="z-50 max-w-[240px] bg-surface border border-line px-3 py-2 text-xs text-fg-2 leading-relaxed vela-popover-content"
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
        <p className="vela-heading text-[26px] sm:text-[28px] leading-8 font-bold tabular-nums text-fg">
          {value}
        </p>

        {delta && (
          <span
            className={`inline-flex items-center text-[11px] font-semibold tabular-nums px-1.5 py-0.5 border leading-none ${deltaTone}`}
            style={{ borderRadius: 999 }}
          >
            {delta.label}
          </span>
        )}
      </div>

      {sub && (
        <p className="text-xs text-muted leading-snug truncate">{sub}</p>
      )}
    </div>
  );
}
