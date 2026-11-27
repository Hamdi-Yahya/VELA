import { useEffect, type ReactNode } from "react";
import { X, AlertTriangle, CheckCircle, Info, AlertCircle } from "lucide-react";
import { useUiStore } from "../../lib/store/useUiStore";
import type { ToastItem } from "../../lib/types.extra";

const ICONS: Record<ToastItem["kind"], ReactNode> = {
  info: <Info size={15} />,
  success: <CheckCircle size={15} />,
  warning: <AlertTriangle size={15} />,
  error: <AlertCircle size={15} />,
};

const TONE: Record<ToastItem["kind"], string> = {
  info: "border-line text-fg",
  success: "border-good text-good",
  warning: "border-warning text-warning",
  error: "border-critical text-critical",
};

function ToastBanner({ item }: { item: ToastItem }) {
  const removeToast = useUiStore((s) => s.removeToast);

  useEffect(() => {
    const t = setTimeout(() => removeToast(item.id), 4000);
    return () => clearTimeout(t);
  }, [item.id, removeToast]);

  return (
    <div
      className={`flex items-start gap-2 bg-surface border border-line border-l-2 ${TONE[item.kind]} px-3 py-2.5`}
      style={{ borderRadius: "var(--radius-sm)" }}
      role="alert"
    >
      <span className="mt-0.5 shrink-0">{ICONS[item.kind]}</span>
      <p className="text-sm text-fg flex-1">{item.message}</p>
      <button
        onClick={() => removeToast(item.id)}
        className="text-muted hover:text-fg transition-colors mt-0.5"
        aria-label="Tutup"
      >
        <X size={14} />
      </button>
    </div>
  );
}

/** Container toast — fixed bottom-right */
export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80"
      aria-live="polite"
      aria-label="Notifikasi"
    >
      {toasts.map((t) => (
        <ToastBanner key={t.id} item={t} />
      ))}
    </div>
  );
}
