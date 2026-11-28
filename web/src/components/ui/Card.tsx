import type { HTMLAttributes } from "react";

type CardTone = "default" | "critical" | "warning" | "good" | "accent";

const TONE_BORDER: Record<CardTone, string> = {
  default: "border-line",
  critical: "border-l-[3px] border-l-critical border-line",
  warning: "border-l-[3px] border-l-warning border-line",
  good: "border-l-[3px] border-l-good border-line",
  accent: "border-l-[3px] border-l-accent border-accent-border/70",
};

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  padding?: "sm" | "md" | "lg";
  interactive?: boolean;
}

const PADDING = { sm: "p-3.5", md: "p-4 sm:p-5", lg: "p-5 sm:p-6" };

/** Card studio berlapis — elevasi halus, border presisi, opsi hover interaktif */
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
        interactive ? "interactive-card" : "",
        TONE_BORDER[tone],
        PADDING[padding],
        className,
      ].join(" ")}
      style={{
        borderRadius: "var(--radius-md)",
        boxShadow: interactive ? undefined : "var(--shadow-xs)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
