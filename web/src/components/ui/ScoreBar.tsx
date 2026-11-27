
interface ScoreBarProps {
  value: number; // 0–100
  label?: string;
  showValue?: boolean;
}

/** Progress bar horizontal monochrome — tanpa warna status */
export default function ScoreBar({ value, label, showValue = true }: ScoreBarProps) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className="flex flex-col gap-1">
      {(label || showValue) && (
        <div className="flex justify-between items-baseline">
          {label && <span className="text-xs text-fg-2">{label}</span>}
          {showValue && (
            <span className="text-xs tabular-nums text-muted">{clamped.toFixed(0)}%</span>
          )}
        </div>
      )}
      <div className="h-1.5 bg-subtle w-full overflow-hidden" style={{ borderRadius: 2 }}>
        <div
          className="h-full bg-fg transition-[width]"
          style={{ width: `${clamped}%`, borderRadius: 2 }}
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  );
}
