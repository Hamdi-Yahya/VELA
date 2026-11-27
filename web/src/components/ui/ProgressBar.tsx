interface ProgressBarProps {
  value: number; // 0-100
  label?: string;
  showPercent?: boolean;
}

/** Progress bar linear monokrom untuk upload file dan job proses */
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
          {label && <span className="text-fg-2 truncate">{label}</span>}
          {showPercent && (
            <span className="text-muted tabular-nums ml-auto">{clamped}%</span>
          )}
        </div>
      )}
      <div
        className="h-1.5 w-full bg-subtle overflow-hidden"
        style={{ borderRadius: 2 }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-fg transition-[width]"
          style={{ width: `${clamped}%`, borderRadius: 2 }}
        />
      </div>
    </div>
  );
}

