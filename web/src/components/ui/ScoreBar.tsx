import * as Tooltip from "@radix-ui/react-tooltip";

interface ScoreBarProps {
  value: number; // 0-100
  label?: string;
  showValue?: boolean;
  tooltip?: string;
  tone?: "neutral" | "empiris" | "literatur";
}

/** Progress bar horizontal presisi 0-100 dengan dukungan aksen Dual-Compass */
export default function ScoreBar({
  value,
  label,
  showValue = true,
  tooltip,
  tone = "empiris",
}: ScoreBarProps) {
  const safe = Number.isFinite(value) ? value : 0;
  const clamped = Math.min(100, Math.max(0, safe));

  const fillClass =
    tone === "literatur"
      ? "bg-literatur-vivid"
      : tone === "neutral"
        ? "bg-fg"
        : "bg-empiris-vivid";

  const content = (
    <div className="flex flex-col gap-1.5">
      {(label || showValue) && (
        <div className="flex justify-between items-baseline gap-2">
          {label && (
            <span className="text-[12.5px] font-medium text-fg-2 truncate">
              {label}
            </span>
          )}
          {showValue && (
            <span className="text-[12.5px] font-semibold tabular-nums text-fg ml-auto">
              {Math.round(clamped)}%
            </span>
          )}
        </div>
      )}
      <div
        className="h-2 bg-subtle w-full overflow-hidden border border-line/80"
        style={{ borderRadius: 999 }}
      >
        <div
          className={`h-full ${fillClass} transition-[width] duration-[220ms] ease-out`}
          style={{ width: `${clamped}%`, borderRadius: 999 }}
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
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <div className="cursor-help">{content}</div>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="top"
            sideOffset={6}
            className="z-50 max-w-[240px] bg-surface border border-line px-3 py-2 text-xs text-fg-2 vela-popover-content"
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
