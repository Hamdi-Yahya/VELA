import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";

type StatusKind = "critical" | "warning" | "good" | "info";

const ICONS: Record<StatusKind, ReactNode> = {
  critical: <AlertCircle size={13} strokeWidth={1.5} aria-hidden />,
  warning: <AlertTriangle size={13} strokeWidth={1.5} aria-hidden />,
  good: <CheckCircle2 size={13} strokeWidth={1.5} aria-hidden />,
  info: <Info size={13} strokeWidth={1.5} aria-hidden />,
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

/** Badge status — selalu ikon + teks; info selalu netral tanpa warna (design.md §4.1 & §9) */
export default function StatusBadge({
  kind,
  label,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 whitespace-nowrap",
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
