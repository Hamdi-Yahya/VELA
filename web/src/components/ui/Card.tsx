import type { HTMLAttributes } from "react";

type CardTone = "default" | "critical" | "warning" | "good";

const TONE_BORDER: Record<CardTone, string> = {
  default: "border-line",
  critical: "border-line border-l-[3px] border-l-critical",
  warning: "border-line border-l-[3px] border-l-warning",
  good: "border-line border-l-[3px] border-l-good",
};

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  padding?: "sm" | "md" | "lg";
  interactive?: boolean;
}

/** Padding 16px (mobile) / 20px (desktop) sesuai design.md §4.3 */
const PADDING = {
  sm: "p-3.5",
  md: "p-4 sm:p-5",
  lg: "p-4 sm:p-5",
};

/** Card dasar — border 1px, radius md, tanpa shadow, garis kiri 3px untuk status (design.md §4.3 & §9) */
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
          ? "hover:border-line-strong transition-colors duration-[120ms] ease-out"
          : "",
        TONE_BORDER[tone],
        PADDING[padding],
        className,
      ].join(" ")}
      style={{ borderRadius: "var(--radius-md)", ...style }}
    >
      {children}
    </div>
  );
}
