import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger-outline";
type ButtonSize = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-fg border border-transparent hover:bg-accent-hover shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-accent)] disabled:opacity-45 disabled:shadow-none",
  secondary:
    "bg-surface border border-line text-fg hover:border-line-hover hover:bg-subtle shadow-[var(--shadow-xs)] disabled:opacity-45",
  ghost:
    "text-fg-2 border border-transparent hover:bg-subtle hover:text-fg disabled:opacity-45",
  "danger-outline":
    "bg-surface border border-critical-border text-critical hover:bg-critical-bg hover:border-critical disabled:opacity-45",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs gap-1.5",
  md: "px-4 py-2 text-sm gap-2",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  children,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={[
        "inline-flex items-center justify-center font-medium transition-all duration-150 cursor-pointer select-none",
        "active:scale-[0.98] disabled:active:scale-100 disabled:cursor-not-allowed",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(" ")}
      style={{ borderRadius: "var(--radius-sm)" }}
    >
      {loading ? (
        <span
          className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0"
          aria-hidden
        />
      ) : (
        icon && <span className="shrink-0 inline-flex">{icon}</span>
      )}
      {children}
    </button>
  );
}
