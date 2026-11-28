import type { ReactNode } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { ArrowDownRight, ArrowUpRight, Info } from "lucide-react";

export interface MetricDelta {
  label: string;
  positive?: boolean;
  neutral?: boolean;
}

interface MetricProps {
  value: string | number;
  label: string;
  sub?: string;
  tooltip?: string;
  delta?: MetricDelta;
  icon?: ReactNode;
  accent?: boolean;
}

/** Tampilan metrik studio — angka tabular, delta opsional, dan tooltip penjelasan interaktif */
export default function Metric({
  value,
  label,
  sub,
  tooltip,
  delta,
  icon,
  accent = false,
}: MetricProps) {
  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {icon && <span className="text-muted shrink-0">{icon}</span>}
          <p className="text-[11px] font-semibold text-muted uppercase tracking-wider truncate">
            {label}
          </p>
        </div>
        {tooltip && (
          <Tooltip.Provider delayDuration={180}>
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  className="text-muted/70 hover:text-accent transition-colors shrink-0 cursor-help"
                  aria-label={`Penjelasan ${label}`}
                >
                  <Info size={13} />
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="top"
                  sideOffset={6}
                  className="z-50 max-w-[230px] bg-surface-elevated border border-line px-3 py-2 text-xs text-fg-2 leading-relaxed animate-popover-in"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    boxShadow: "var(--shadow-md)",
                  }}
                >
                  {tooltip}
                  <Tooltip.Arrow className="fill-line" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
        )}
      </div>

      <div className="flex items-baseline flex-wrap gap-2">
        <p
          className={[
            "text-2xl sm:text-[26px] leading-tight font-bold tabular-nums tracking-tight",
            accent ? "text-accent" : "text-fg",
          ].join(" ")}
        >
          {value}
        </p>

        {delta && (
          <span
            className={[
              "inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full border",
              delta.neutral
                ? "bg-subtle text-muted border-line"
                : delta.positive
                  ? "bg-good-bg text-good border-good-border"
                  : "bg-critical-bg text-critical border-critical-border",
            ].join(" ")}
          >
            {!delta.neutral &&
              (delta.positive ? (
                <ArrowUpRight size={11} />
              ) : (
                <ArrowDownRight size={11} />
              ))}
            {delta.label}
          </span>
        )}
      </div>

      {sub && <p className="text-xs text-muted leading-snug truncate">{sub}</p>}
    </div>
  );
}
