import { useEffect, useState, type ReactNode } from "react";
import { X, AlertTriangle, CheckCircle2, Info, AlertCircle } from "lucide-react";
import { useUiStore, type UiToastItem } from "../../lib/store/useUiStore";

const ICONS: Record<UiToastItem["kind"], ReactNode> = {
  info: <Info size={16} />,
  success: <CheckCircle2 size={16} />,
  warning: <AlertTriangle size={16} />,
  error: <AlertCircle size={16} />,
};

const TONE: Record<
  UiToastItem["kind"],
  { border: string; icon: string; bar: string }
> = {
  info: {
    border: "border-l-accent",
    icon: "text-accent",
    bar: "bg-accent",
  },
  success: {
    border: "border-l-good",
    icon: "text-good",
    bar: "bg-good",
  },
  warning: {
    border: "border-l-warning",
    icon: "text-warning",
    bar: "bg-warning",
  },
  error: {
    border: "border-l-critical",
    icon: "text-critical",
    bar: "bg-critical",
  },
};

function ToastBanner({ item }: { item: UiToastItem }) {
  const removeToast = useUiStore((s) => s.removeToast);
  const [paused, setPaused] = useState(false);
  const duration = item.durationMs ?? 4500;
  const tone = TONE[item.kind];

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => removeToast(item.id), duration);
    return () => clearTimeout(t);
  }, [item.id, duration, paused, removeToast]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative overflow-hidden bg-surface-elevated border border-line border-l-[3px] ${tone.border} px-3.5 py-3 animate-popover-in`}
      style={{
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--shadow-lg)",
      }}
      role="alert"
    >
      <div className="flex items-start gap-2.5">
        <span className={`mt-0.5 shrink-0 ${tone.icon}`}>{ICONS[item.kind]}</span>
        <div className="flex-1 min-w-0 space-y-1.5">
          <p className="text-xs sm:text-[13px] font-medium text-fg leading-snug">
            {item.message}
          </p>
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action?.onClick();
                removeToast(item.id);
              }}
              className="inline-flex items-center text-xs font-semibold text-accent hover:underline underline-offset-4 cursor-pointer"
            >
              {item.action.label}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => removeToast(item.id)}
          className="text-muted hover:text-fg transition-colors p-0.5 cursor-pointer shrink-0"
          aria-label="Tutup notifikasi"
        >
          <X size={14} />
        </button>
      </div>

      {/* Progress bar waktu tutup */}
      <div
        aria-hidden
        className={`absolute bottom-0 left-0 right-0 h-[2px] ${tone.bar} origin-left opacity-75`}
        style={{
          animation: `dora-toast-shrink ${duration}ms linear forwards`,
          animationPlayState: paused ? "paused" : "running",
        }}
      />
    </div>
  );
}

/** Container toast — fixed bottom-right dengan dukungan aksi & progress bar */
export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-[min(340px,calc(100vw-2rem))] print:hidden"
      aria-live="polite"
      aria-label="Notifikasi"
    >
      {toasts.map((t) => (
        <ToastBanner key={t.id} item={t} />
      ))}
    </div>
  );
}
