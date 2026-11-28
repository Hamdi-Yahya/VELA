import * as Tooltip from "@radix-ui/react-tooltip";

interface ScoreBarProps {
  value: number; // 0–100
  label?: string;
  showValue?: boolean;
  tone?: "accent" | "good" | "warning" | "critical";
  tooltip?: string;
}

const BAR_FILL: Record<NonNullable<ScoreBarProps["tone"]>, string> = {
  accent: "bg-accent",
  good: "bg-good",
  warning: "bg-warning",
  critical: "bg-critical",
};

/** Progress bar horizontal dengan aksen adaptif dan animasi lebar mulus */
export default function ScoreBar({
  value,
  label,
  showValue = true,
  tone = "accent",
  tooltip,
}: ScoreBarProps) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));

  const content = (
    <div className="flex flex-col gap-1.5">
      {(label || showValue) && (
        <div className="flex justify-between items-baseline gap-2">
          {label && <span className="text-xs font-medium text-fg-2 truncate">{label}</span>}
          {showValue && (
            <span className="text-xs font-semibold tabular-nums text-fg ml-auto">
              {clamped.toFixed(0)}%
            </span>
          )}
        </div>
      )}
      <div className="h-2 bg-subtle w-full overflow-hidden rounded-full border border-line/60">
        <div
          className={`h-full ${BAR_FILL[tone]} rounded-full transition-[width] duration-500 ease-out`}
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
            className="z-50 max-w-[240px] bg-surface-elevated border border-line px-3 py-2 text-xs text-fg-2 animate-popover-in"
            style={{ borderRadius: "var(--radius-sm)", boxShadow: "var(--shadow-md)" }}
          >
            {tooltip}
            <Tooltip.Arrow className="fill-line" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

interface HealthGaugeProps {
  score: number; // 0-100
  size?: number;
  label?: string;
  sublabel?: string;
}

/** Ring visual skor kesehatan dataset (0–100) dengan transisi stroke SVG */
export function HealthGauge({
  score,
  size = 112,
  label = "Skor Kesehatan",
  sublabel,
}: HealthGaugeProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(Number.isFinite(score) ? score : 0)));
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  const colorVar =
    clamped >= 85
      ? "var(--good)"
      : clamped >= 65
        ? "var(--warning)"
        : "var(--critical)";

  const statusText =
    clamped >= 85 ? "Sangat Baik" : clamped >= 65 ? "Perlu Periksa" : "Perlu Perbaikan";

  return (
    <div className="flex flex-col items-center gap-2 shrink-0">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`${label}: ${clamped} dari 100`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--subtle)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={colorVar}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold text-fg tabular-nums leading-none">
            {clamped}
          </span>
          <span className="text-[10px] font-medium text-muted mt-0.5">/ 100</span>
        </div>
      </div>
      <div className="text-center">
        <p className="text-xs font-semibold text-fg">{sublabel ?? statusText}</p>
        <p className="text-[11px] text-muted">{label}</p>
      </div>
    </div>
  );
}
