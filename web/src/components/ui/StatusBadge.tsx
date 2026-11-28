import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";

type StatusKind = "critical" | "warning" | "good" | "info";

const ICONS: Record<StatusKind, ReactNode> = {
  critical: <AlertCircle size={13} aria-hidden />,
  warning: <AlertTriangle size={13} aria-hidden />,
  good: <CheckCircle2 size={13} aria-hidden />,
  info: <Info size={13} aria-hidden />,
};

const STYLES: Record<StatusKind, string> = {
  critical: "bg-critical-bg text-critical border-critical-border",
  warning: "bg-warning-bg text-warning border-warning-border",
  good: "bg-good-bg text-good border-good-border",
  info: "bg-accent-soft text-accent border-accent-border",
};

interface StatusBadgeProps {
  kind: StatusKind;
  label: string;
  className?: string;
}

/** Badge status — selalu ikon + teks dengan border semantik halus */
export default function StatusBadge({
  kind,
  label,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 border rounded-full whitespace-nowrap",
        STYLES[kind],
        className,
      ].join(" ")}
    >
      {ICONS[kind]}
      {label}
    </span>
  );
}
