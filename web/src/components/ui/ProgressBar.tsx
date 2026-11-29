interface ProgressBarProps {
  value: number; // 0-100
  label?: string;
  showPercent?: boolean;
}

/** Progress bar linear monokrom sesuai design.md §4.1 & §9 */
export default function ProgressBar({
  value,
  label,
  showPercent = true,
}: ProgressBarProps) {
  const safe = Number.isFinite(value) ? value : 0;
  const clamped = Math.min(100, Math.max(0, Math.round(safe)));
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-[13px]">
          {label && <span className="text-fg-2 truncate">{label}</span>}
          {showPercent && (
            <span className="text-fg font-medium tabular-nums ml-auto">
              {clamped}%
            </span>
          )}
        </div>
      )}
      <div
        className="h-1.5 w-full bg-subtle overflow-hidden border border-line"
        style={{ borderRadius: 3 }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-fg transition-[width] duration-[180ms] ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
