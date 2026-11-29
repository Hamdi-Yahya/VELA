import { useEffect, useState, type ReactNode } from "react";
import { X, AlertTriangle, CheckCircle2, Info, AlertCircle } from "lucide-react";
import { useUiStore, type UiToastItem } from "../../lib/store/useUiStore";

const ICONS: Record<UiToastItem["kind"], ReactNode> = {
  info: <Info size={15} strokeWidth={1.5} />,
  success: <CheckCircle2 size={15} strokeWidth={1.5} />,
  warning: <AlertTriangle size={15} strokeWidth={1.5} />,
  error: <AlertCircle size={15} strokeWidth={1.5} />,
};

const TONE: Record<UiToastItem["kind"], { border: string; icon: string }> = {
  info: { border: "border-l-line-strong", icon: "text-fg-2" },
  success: { border: "border-l-good", icon: "text-good" },
  warning: { border: "border-l-warning", icon: "text-warning" },
  error: { border: "border-l-critical", icon: "text-critical" },
};

function ToastBanner({ item }: { item: UiToastItem }) {
  const removeToast = useUiStore((s) => s.removeToast);
  const [paused, setPaused] = useState(false);
  const duration = item.durationMs ?? (item.action ? 6000 : 3500);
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
      className={`bg-surface border border-line border-l-[3px] ${tone.border} px-3.5 py-3 dora-panel-enter`}
      style={{
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--popover-shadow)",
      }}
      role="alert"
    >
      <div className="flex items-start gap-2.5">
        <span className={`mt-0.5 shrink-0 ${tone.icon}`}>{ICONS[item.kind]}</span>
        <div className="flex-1 min-w-0 space-y-1">
          <p className="text-[13px] text-fg leading-snug">{item.message}</p>
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action?.onClick();
                removeToast(item.id);
              }}
              className="text-xs font-medium text-fg underline underline-offset-4 hover:opacity-80 cursor-pointer"
            >
              {item.action.label}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => removeToast(item.id)}
          className="text-muted hover:text-fg transition-colors duration-[120ms] ease-out p-0.5 cursor-pointer shrink-0"
          aria-label="Tutup notifikasi"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}

/** Container toast — fixed bottom-right sesuai design.md §7.5–§7.6 */
export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[min(340px,calc(100vw-2rem))] print:hidden"
      aria-live="polite"
      aria-label="Notifikasi"
    >
      {toasts.map((t) => (
        <ToastBanner key={t.id} item={t} />
      ))}
    </div>
  );
}
