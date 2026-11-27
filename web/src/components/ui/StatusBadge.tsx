import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle, Info } from "lucide-react";

type StatusKind = "critical" | "warning" | "good" | "info";

const ICONS: Record<StatusKind, ReactNode> = {
  critical: <AlertCircle size={14} aria-hidden />,
  warning: <AlertTriangle size={14} aria-hidden />,
  good: <CheckCircle size={14} aria-hidden />,
  info: <Info size={14} aria-hidden />,
};

const STYLES: Record<StatusKind, string> = {
  critical: "bg-critical-bg text-critical",
  warning: "bg-warning-bg text-warning",
  good: "bg-good-bg text-good",
  info: "bg-subtle text-fg-2",
};

interface StatusBadgeProps {
  kind: StatusKind;
  label: string;
  className?: string;
}

/** Badge status — selalu ikon + teks, tidak pernah warna saja */
export default function StatusBadge({ kind, label, className = "" }: StatusBadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5",
        STYLES[kind],
        className,
      ].join(" ")}
      style={{ borderRadius: "var(--radius-sm)" }}
    >
      {ICONS[kind]}
      {label}
    </span>
  );
}
