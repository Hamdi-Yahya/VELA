interface ProgressBarProps {
  value: number; // 0-100
  label?: string;
  showPercent?: boolean;
}

/** Progress bar linear beraksen indigo untuk upload file dan job proses */
export default function ProgressBar({
  value,
  label,
  showPercent = true,
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-xs">
          {label && <span className="text-fg-2 font-medium truncate">{label}</span>}
          {showPercent && (
            <span className="text-accent font-semibold tabular-nums ml-auto">
              {clamped}%
            </span>
          )}
        </div>
      )}
      <div
        className="h-2 w-full bg-subtle overflow-hidden rounded-full border border-line/60"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-accent rounded-full transition-[width] duration-300 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
