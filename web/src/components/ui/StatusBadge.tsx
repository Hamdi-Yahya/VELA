import type { ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Compass,
  BookOpen,
  Info,
} from "lucide-react";

export type StatusKind =
  | "critical"
  | "warning"
  | "good"
  | "info"
  | "empiris"
  | "literatur";

const ICONS: Record<StatusKind, ReactNode> = {
  critical: <AlertCircle size={12} strokeWidth={1.85} aria-hidden />,
  warning: <AlertTriangle size={12} strokeWidth={1.85} aria-hidden />,
  good: <CheckCircle2 size={12} strokeWidth={1.85} aria-hidden />,
  info: <Info size={12} strokeWidth={1.85} aria-hidden />,
  empiris: <Compass size={12} strokeWidth={1.85} aria-hidden />,
  literatur: <BookOpen size={12} strokeWidth={1.85} aria-hidden />,
};

const STYLES: Record<StatusKind, string> = {
  critical: "bg-critical-bg text-critical border border-critical/25",
  warning: "bg-warning-bg text-warning border border-warning/25",
  good: "bg-good-bg text-good border border-good/25",
  info: "bg-subtle text-fg-2 border border-line",
  empiris: "bg-empiris-bg text-empiris border border-empiris-border",
  literatur: "bg-literatur-bg text-literatur border border-literatur-border",
};

interface StatusBadgeProps {
  kind: StatusKind;
  label: string;
  className?: string;
}

/** Badge status VELA — ikon + teks presisi dengan kontras terkalibrasi */
export default function StatusBadge({
  kind,
  label,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 text-[11.5px] font-semibold px-2.5 py-[3px] whitespace-nowrap leading-none",
        STYLES[kind],
        className,
      ].join(" ")}
      style={{ borderRadius: 999 }}
    >
      {ICONS[kind]}
      <span>{label}</span>
    </span>
  );
}
