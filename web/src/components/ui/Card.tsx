import type { HTMLAttributes } from "react";

type CardTone = "default" | "critical" | "warning" | "good";

const TONE_BORDER: Record<CardTone, string> = {
  default: "border-line",
  critical: "border-l-2 border-l-critical border-line",
  warning: "border-l-2 border-l-warning border-line",
  good: "border-l-2 border-l-good border-line",
};

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  padding?: "sm" | "md" | "lg";
}

const PADDING = { sm: "p-3", md: "p-4", lg: "p-6" };

/** Card dasar — border tipis, tanpa shadow, radius kontekstual */
export default function Card({
  tone = "default",
  padding = "md",
  children,
  className = "",
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={[
        "bg-surface border",
        TONE_BORDER[tone],
        PADDING[padding],
        className,
      ].join(" ")}
      style={{ borderRadius: "var(--radius-md)" }}
    >
      {children}
    </div>
  );
}
