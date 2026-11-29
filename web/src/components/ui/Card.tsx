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
  critical: "border-line border-l-[3px] border-l-critical",
  warning: "border-line border-l-[3px] border-l-warning",
  good: "border-line border-l-[3px] border-l-good",
  empiris: "border-empiris-border border-l-[3px] border-l-empiris-vivid",
  literatur: "border-literatur-border border-l-[3px] border-l-literatur-vivid",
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

/** Card VELA — permukaan presisi dengan radius melengkung halus & dukungan aksen Dual-Compass */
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
        "bg-surface border",
        interactive
          ? "hover:border-empiris/50 transition-all duration-[150ms] ease-out"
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
      {children}
    </div>
  );
}
