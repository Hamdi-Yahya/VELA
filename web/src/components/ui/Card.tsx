import type { HTMLAttributes } from "react";

export type CardTone =
  | "default"
  | "critical"
  | "warning"
  | "good"
  | "empiris"
  | "literatur";

const TONE_BORDER: Record<CardTone, string> = {
  default: "border-line",
  critical: "border-critical/30",
  warning: "border-warning/30",
  good: "border-good/30",
  empiris: "border-empiris-border",
  literatur: "border-literatur-border",
};

const TONE_TOP_ACCENT: Partial<Record<CardTone, string>> = {
  critical: "bg-critical",
  warning: "bg-warning",
  good: "bg-good",
  empiris: "bg-empiris-vivid",
  literatur: "bg-literatur-vivid",
};

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  padding?: "none" | "sm" | "md" | "lg";
  interactive?: boolean;
}

const PADDING = {
  none: "",
  sm: "p-3.5",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

/** Card VELA — permukaan presisi berlapis dengan top-hairline Dual-Compass & elevasi optik */
export default function Card({
  tone = "default",
  padding = "md",
  interactive = false,
  children,
  className = "",
  style,
  ...props
}: CardProps) {
  const accentBar = TONE_TOP_ACCENT[tone];

  return (
    <div
      {...props}
      className={[
        "relative bg-surface border overflow-hidden",
        interactive
          ? "vela-card-interactive [@media(hover:hover)]:hover:border-empiris/45"
          : "",
        TONE_BORDER[tone],
        PADDING[padding],
        className,
      ].join(" ")}
      style={{
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--card-shadow)",
        ...style,
      }}
    >
      {accentBar && (
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${accentBar} opacity-90`}
        />
      )}
      {children}
    </div>
  );
}
