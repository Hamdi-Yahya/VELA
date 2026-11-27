import Button from "./Button";

interface ErrorStateProps {
  title?: string;
  reason?: string;
  onRetry?: () => void;
}

/** Tampilan error — border kiri merah + pesan + tombol coba lagi */
export default function ErrorState({
  title = "Terjadi Kesalahan",
  reason,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      className="border-l-2 border-critical bg-critical-bg px-4 py-4 flex flex-col gap-2"
      style={{ borderRadius: "var(--radius-sm)" }}
      role="alert"
    >
      <p className="font-semibold text-sm text-fg">{title}</p>
      {reason && <p className="text-xs text-fg-2">{reason}</p>}
      {onRetry && (
        <div className="mt-1">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Coba Lagi
          </Button>
        </div>
      )}
    </div>
  );
}
