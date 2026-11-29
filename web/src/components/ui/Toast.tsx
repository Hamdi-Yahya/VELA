import { useEffect, useState, type ReactNode } from "react";
import { X, AlertTriangle, CheckCircle2, Info, AlertCircle } from "lucide-react";
import { useUiStore, type UiToastItem } from "../../lib/store/useUiStore";

const ICONS: Record<UiToastItem["kind"], ReactNode> = {
  info: <Info size={15} strokeWidth={1.7} />,
  success: <CheckCircle2 size={15} strokeWidth={1.7} />,
  warning: <AlertTriangle size={15} strokeWidth={1.7} />,
  error: <AlertCircle size={15} strokeWidth={1.7} />,
};

const TONE: Record<
  UiToastItem["kind"],
  { iconBg: string; bar: string; icon: string }
> = {
  info: {
    iconBg: "bg-empiris-bg border-empiris-border",
    bar: "bg-empiris-vivid",
    icon: "text-empiris",
  },
  success: {
    iconBg: "bg-good-bg border-good/25",
    bar: "bg-good",
    icon: "text-good",
  },
  warning: {
    iconBg: "bg-warning-bg border-warning/25",
    bar: "bg-warning",
    icon: "text-warning",
  },
  error: {
    iconBg: "bg-critical-bg border-critical/25",
    bar: "bg-critical",
    icon: "text-critical",
  },
};

function ToastBanner({ item }: { item: UiToastItem }) {
  const removeToast = useUiStore((s) => s.removeToast);
  const [paused, setPaused] = useState(false);
  const duration = item.durationMs ?? (item.action ? 6000 : 3800);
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
      className="relative overflow-hidden bg-surface border border-line px-3.5 py-3 vela-toast-enter"
      style={{
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--popover-shadow)",
      }}
      role="alert"
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`w-6 h-6 flex items-center justify-center border shrink-0 mt-0.5 ${tone.iconBg} ${tone.icon}`}
          style={{ borderRadius: "var(--radius-xs)" }}
        >
          {ICONS[item.kind]}
        </span>
        <div className="flex-1 min-w-0 space-y-1.5 pt-0.5">
          <p className="text-[13px] font-medium text-fg leading-snug">
            {item.message}
          </p>
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action?.onClick();
                removeToast(item.id);
              }}
              className="text-xs font-semibold text-empiris hover:underline underline-offset-4 cursor-pointer"
            >
              {item.action.label}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => removeToast(item.id)}
          className="vela-pressable text-muted hover:text-fg hover:bg-subtle p-1 cursor-pointer shrink-0"
          style={{ borderRadius: "var(--radius-xs)" }}
          aria-label="Tutup notifikasi"
        >
          <X size={14} strokeWidth={1.6} />
        </button>
      </div>

      {/* Live pause-on-hover countdown hairline (Sonner principle) */}
      <div
        aria-hidden
        className={`absolute inset-x-0 bottom-0 h-[2px] ${tone.bar} opacity-75 vela-toast-progress`}
        style={{
          animationDuration: `${duration}ms`,
          animationPlayState: paused ? "paused" : "running",
        }}
      />
    </div>
  );
}

/** Container toast VELA — fixed bottom-right dengan progress bar pause-on-hover */
export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-[min(356px,calc(100vw-2rem))] print:hidden"
      aria-live="polite"
      aria-label="Notifikasi"
    >
      {toasts.map((t) => (
        <ToastBanner key={t.id} item={t} />
      ))}
    </div>
  );
}
