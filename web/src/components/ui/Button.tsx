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
    "bg-inverse text-on-inverse hover:opacity-90 disabled:opacity-40",
  secondary:
    "bg-subtle border border-line text-fg hover:bg-line disabled:opacity-40",
  ghost:
    "text-fg-2 hover:bg-subtle disabled:opacity-40",
  "danger-outline":
    "border border-critical text-critical hover:bg-critical-bg disabled:opacity-40",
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
        "inline-flex items-center justify-center font-medium transition-colors cursor-pointer",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-strong",
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(" ")}
      style={{ borderRadius: "var(--radius-sm)" }}
    >
      {loading ? (
        <span
          className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin"
          aria-hidden
        />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}
