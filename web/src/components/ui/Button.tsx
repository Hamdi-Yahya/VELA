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
    "bg-inverse text-on-inverse border border-line-strong hover:opacity-90 disabled:opacity-40",
  secondary:
    "bg-surface border border-line text-fg hover:border-line-strong hover:bg-subtle disabled:opacity-40",
  ghost:
    "text-fg-2 border border-transparent hover:bg-subtle hover:text-fg disabled:opacity-40",
  "danger-outline":
    "bg-surface border border-critical text-critical hover:bg-critical-bg disabled:opacity-40",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs gap-1.5",
  md: "px-4 py-2 text-[13px] gap-2",
};

/** Tombol dasar sesuai design.md §4.3 & §9 */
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
        "inline-flex items-center justify-center font-medium transition-colors duration-[120ms] ease-out cursor-pointer select-none",
        "disabled:cursor-not-allowed",
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(" ")}
      style={{ borderRadius: "var(--radius-md)" }}
    >
      {loading ? (
        <span
          className="w-3.5 h-3.5 border-[1.5px] border-current border-t-transparent rounded-full animate-spin shrink-0"
          aria-hidden
        />
      ) : (
        icon && <span className="shrink-0 inline-flex">{icon}</span>
      )}
      {children}
    </button>
  );
}
