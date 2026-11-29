import type { InputHTMLAttributes, SelectHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

/** Input teks presisi VELA dengan optical focus halo & hover kalibrasi */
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
        <label
          htmlFor={inputId}
          className="text-[12.5px] font-medium text-fg"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={[
          "w-full border border-line bg-surface text-fg text-[13.5px] px-3 py-2 placeholder:text-muted/85",
          "transition-[border-color,box-shadow,background-color] duration-[130ms] ease-out",
          "[@media(hover:hover)]:hover:border-fg/30 focus:outline-none focus:border-empiris-vivid focus:shadow-[var(--focus-ring)]",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          error ? "border-critical focus:border-critical" : "",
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
      className="inline-flex items-center gap-2 cursor-pointer select-none text-[13px] text-fg-2 hover:text-fg transition-colors duration-[120ms] ease-out"
    >
      <input
        type="checkbox"
        id={checkId}
        className={["accent-empiris w-4 h-4 cursor-pointer rounded", className].join(" ")}
        {...props}
      />
      <span>{label}</span>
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
        <label
          htmlFor={selectId}
          className="text-[12.5px] font-medium text-fg"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={[
          "w-full border border-line bg-surface text-fg text-[13.5px] px-3 py-2 cursor-pointer",
          "transition-[border-color,box-shadow,background-color] duration-[130ms] ease-out",
          "[@media(hover:hover)]:hover:border-fg/30 focus:outline-none focus:border-empiris-vivid focus:shadow-[var(--focus-ring)]",
          "disabled:opacity-50",
          error ? "border-critical focus:border-critical" : "",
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
