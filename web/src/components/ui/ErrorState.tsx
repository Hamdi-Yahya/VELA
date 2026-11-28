import { AlertCircle } from "lucide-react";
import Button from "./Button";

interface ErrorStateProps {
  title?: string;
  reason?: string;
  onRetry?: () => void;
}

/** Tampilan error — kartu semantik dengan ikon, penjelasan jelas, dan tombol coba lagi */
export default function ErrorState({
  title = "Terjadi Kesalahan",
  reason,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      className="border border-critical-border border-l-[3px] border-l-critical bg-critical-bg px-4 py-3.5 flex items-start gap-3 animate-fade-in"
      style={{ borderRadius: "var(--radius-md)" }}
      role="alert"
    >
      <AlertCircle size={16} className="text-critical shrink-0 mt-0.5" aria-hidden />
      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
        <p className="font-semibold text-sm text-fg">{title}</p>
        {reason && <p className="text-xs text-fg-2 leading-relaxed">{reason}</p>}
        {onRetry && (
          <div className="mt-1">
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Coba Lagi
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
