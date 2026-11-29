import { AlertCircle } from "lucide-react";
import Button from "./Button";

interface ErrorStateProps {
  title?: string;
  reason?: string;
  onRetry?: () => void;
  altAction?: {
    label: string;
    onClick: () => void;
  };
}

/** State error VELA — permukaan alert presisi dengan opsi pemulihan jelas */
export default function ErrorState({
  title = "Terjadi kesalahan",
  reason,
  onRetry,
  altAction,
}: ErrorStateProps) {
  return (
    <div
      className="relative overflow-hidden border border-critical/30 bg-critical-bg px-4 py-3.5 flex items-start gap-3 vela-panel-enter"
      style={{ borderRadius: "var(--radius-md)" }}
      role="alert"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-critical"
      />
      <div
        className="w-7 h-7 flex items-center justify-center bg-surface border border-critical/25 text-critical shrink-0 mt-0.5"
        style={{ borderRadius: "var(--radius-xs)" }}
      >
        <AlertCircle size={15} strokeWidth={1.7} aria-hidden />
      </div>
      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
        <p className="font-semibold text-[13.5px] text-fg">{title}</p>
        {reason && (
          <p className="text-[13px] text-fg-2 leading-relaxed">{reason}</p>
        )}
        {(onRetry || altAction) && (
          <div className="flex flex-wrap gap-2 mt-1">
            {onRetry && (
              <Button variant="secondary" size="sm" onClick={onRetry}>
                Coba lagi
              </Button>
            )}
            {altAction && (
              <Button variant="ghost" size="sm" onClick={altAction.onClick}>
                {altAction.label}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
