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

/** State error sesuai design.md §7.5 — kartu garis kiri 3px merah + penyebab + tombol coba lagi */
export default function ErrorState({
  title = "Terjadi kesalahan",
  reason,
  onRetry,
  altAction,
}: ErrorStateProps) {
  return (
    <div
      className="border border-line border-l-[3px] border-l-critical bg-critical-bg px-4 py-3.5 flex items-start gap-3"
      style={{ borderRadius: "var(--radius-md)" }}
      role="alert"
    >
      <AlertCircle size={16} strokeWidth={1.5} className="text-critical shrink-0 mt-0.5" aria-hidden />
      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
        <p className="font-semibold text-sm text-fg">{title}</p>
        {reason && <p className="text-[13px] text-fg-2 leading-relaxed">{reason}</p>}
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
