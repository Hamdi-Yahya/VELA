import type { HTMLAttributes } from "react";

export type CardTone =
  | "default"
  | "critical"
  | "warning"
  | "good"
  | "empiris"
  | "literatur";

const TONE_SURFACE: Record<CardTone, string> = {
  default: "bg-surface border-line",
  critical: "bg-[var(--tint-rose)] border-critical/25",
  warning: "bg-[var(--tint-amber)] border-warning/25",
  good: "bg-[var(--tint-sage)] border-good/25",
  empiris: "bg-surface border-line",
  literatur: "bg-[var(--tint-sand)] border-literatur-border",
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

/** Card VELA — permukaan hangat presisi sesuai desain Figcraft */
export default function Card({
  tone = "default",
  padding = "md",
  interactive = false,
  children,
  className = "",
  style,
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={[
        "relative border overflow-hidden",
        interactive
          ? "vela-card-interactive [@media(hover:hover)]:hover:border-empiris/45"
          : "",
        TONE_SURFACE[tone],
        PADDING[padding],
        className,
      ].join(" ")}
      style={{
        borderRadius: "var(--radius-lg)",
        boxShadow: "var(--card-shadow)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
