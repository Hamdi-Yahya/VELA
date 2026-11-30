import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant =
  | "primary"
  | "dark"
  | "secondary"
  | "ghost"
  | "danger-outline"
  | "empiris"
  | "literatur";
type ButtonSize = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--empiris-vivid)] text-[#fffcf7] border border-[var(--empiris-vivid)] [@media(hover:hover)]:hover:opacity-92 disabled:opacity-40",
  dark:
    "bg-inverse text-on-inverse border border-inverse [@media(hover:hover)]:hover:opacity-92 disabled:opacity-40",
  secondary:
    "bg-surface border border-line text-fg [@media(hover:hover)]:hover:border-fg/30 [@media(hover:hover)]:hover:bg-subtle/60 disabled:opacity-40",
  ghost:
    "text-fg-2 border border-transparent [@media(hover:hover)]:hover:bg-subtle [@media(hover:hover)]:hover:text-fg disabled:opacity-40",
  "danger-outline":
    "bg-surface border border-critical/40 text-critical [@media(hover:hover)]:hover:bg-critical-bg [@media(hover:hover)]:hover:border-critical/65 disabled:opacity-40",
  empiris:
    "bg-empiris-bg border border-empiris-border text-empiris [@media(hover:hover)]:hover:border-empiris [@media(hover:hover)]:hover:bg-empiris-bg/90 disabled:opacity-40",
  literatur:
    "bg-literatur-bg border border-literatur-border text-literatur [@media(hover:hover)]:hover:border-literatur [@media(hover:hover)]:hover:bg-literatur-bg/90 disabled:opacity-40",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs gap-1.5 min-h-[30px]",
  md: "px-4 py-2 text-[13px] gap-2 min-h-[36px]",
};

/** Tombol presisi VELA — press feedback 0.975x, specular highlight, dan pointer-guarded hover */
export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  children,
  className = "",
  disabled,
  style,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={[
        "vela-pressable inline-flex items-center justify-center font-medium cursor-pointer select-none whitespace-nowrap",
        "disabled:cursor-not-allowed",
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(" ")}
      style={{
        borderRadius: "var(--radius-sm)",
        boxShadow:
          variant === "primary"
            ? "var(--btn-primary-highlight), 0 1px 2px rgba(15, 23, 42, 0.14)"
            : variant === "secondary"
              ? "0 1px 2px rgba(15, 23, 42, 0.04)"
              : undefined,
        ...style,
      }}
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
