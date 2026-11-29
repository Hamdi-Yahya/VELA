import * as Tooltip from "@radix-ui/react-tooltip";

interface ScoreBarProps {
  value: number; // 0–100
  label?: string;
  showValue?: boolean;
  tooltip?: string;
}

/** Progress bar horizontal monokrom 0–100 sesuai design.md §4.1 & §9 */
export default function ScoreBar({
  value,
  label,
  showValue = true,
  tooltip,
}: ScoreBarProps) {
  const safe = Number.isFinite(value) ? value : 0;
  const clamped = Math.min(100, Math.max(0, safe));

  const content = (
    <div className="flex flex-col gap-1">
      {(label || showValue) && (
        <div className="flex justify-between items-baseline gap-2">
          {label && <span className="text-[13px] text-fg-2 truncate">{label}</span>}
          {showValue && (
            <span className="text-[13px] font-medium tabular-nums text-fg ml-auto">
              {Math.round(clamped)}%
            </span>
          )}
        </div>
      )}
      <div
        className="h-1.5 bg-subtle w-full overflow-hidden border border-line"
        style={{ borderRadius: 3 }}
      >
        <div
          className="h-full bg-fg transition-[width] duration-[180ms] ease-out"
          style={{ width: `${clamped}%` }}
          role="progressbar"
          aria-valuenow={Math.round(clamped)}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  );

  if (!tooltip) return content;

  return (
    <Tooltip.Provider delayDuration={180}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <div className="cursor-help">{content}</div>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="top"
            sideOffset={6}
            className="z-50 max-w-[240px] bg-surface border border-line px-3 py-2 text-xs text-fg-2 dora-panel-enter"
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
  );
}
