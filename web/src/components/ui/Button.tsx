import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant =
  | "primary"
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
    "bg-inverse text-on-inverse border border-inverse hover:opacity-90 disabled:opacity-40",
  secondary:
    "bg-surface border border-line text-fg hover:border-fg/35 hover:bg-subtle disabled:opacity-40",
  ghost:
    "text-fg-2 border border-transparent hover:bg-subtle hover:text-fg disabled:opacity-40",
  "danger-outline":
    "bg-surface border border-critical/50 text-critical hover:bg-critical-bg disabled:opacity-40",
  empiris:
    "bg-empiris-bg border border-empiris-border text-empiris hover:border-empiris disabled:opacity-40",
  literatur:
    "bg-literatur-bg border border-literatur-border text-literatur hover:border-literatur disabled:opacity-40",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs gap-1.5",
  md: "px-4 py-2 text-[13px] gap-2",
};

/** Tombol dasar VELA — sudut melengkung presisi & respons klik halus */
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
        "inline-flex items-center justify-center font-medium transition-all duration-[120ms] ease-out cursor-pointer select-none active:translate-y-[0.5px]",
        "disabled:cursor-not-allowed disabled:active:translate-y-0",
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(" ")}
      style={{ borderRadius: "var(--radius-sm)" }}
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
