import type { InputHTMLAttributes, SelectHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

/** Input teks modern studio dengan accent focus ring */
export function Input({
  label,
  error,
  hint,
  className = "",
  id,
  ...props
}: InputProps) {
  const inputId =
    id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-xs font-semibold text-fg-2">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={[
          "w-full border border-line bg-surface text-fg text-sm px-3 py-2 placeholder:text-muted transition-all",
          "hover:border-line-hover focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          error ? "border-critical focus:border-critical focus:ring-critical/15" : "",
          className,
        ].join(" ")}
        style={{ borderRadius: "var(--radius-sm)" }}
        {...props}
      />
      {error && <p className="text-xs text-critical">{error}</p>}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
}

export function Checkbox({
  label,
  className = "",
  id,
  ...props
}: CheckboxProps) {
  const checkId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  return (
    <label
      htmlFor={checkId}
      className="inline-flex items-center gap-2 cursor-pointer select-none text-xs sm:text-sm text-fg-2 hover:text-fg transition-colors"
    >
      <input
        type="checkbox"
        id={checkId}
        className={[
          "accent-accent w-4 h-4 rounded cursor-pointer",
          className,
        ].join(" ")}
        {...props}
      />
      {label}
    </label>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

export function Select({
  label,
  error,
  options,
  className = "",
  id,
  ...props
}: SelectProps) {
  const selectId =
    id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-xs font-semibold text-fg-2">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={[
          "w-full border border-line bg-surface text-fg text-sm px-3 py-2 transition-all cursor-pointer",
          "hover:border-line-hover focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15",
          "disabled:opacity-50",
          error ? "border-critical" : "",
          className,
        ].join(" ")}
        style={{ borderRadius: "var(--radius-sm)" }}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-critical">{error}</p>}
    </div>
  );
}
