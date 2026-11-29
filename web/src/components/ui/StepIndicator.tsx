import { Check, ChevronRight } from "lucide-react";

export interface StepItem {
  label: string;
  done?: boolean;
  active?: boolean;
  meta?: string;
  onClick?: () => void;
}

/** Indikator 4 langkah utama monokrom sesuai design.md §7.1 */
export default function StepIndicator({ steps }: { steps: StepItem[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-2 text-xs">
      {steps.map((step, i) => {
        const inner = (
          <span
            className={[
              "inline-flex items-center gap-2 px-2.5 py-1.5 border transition-colors duration-[120ms] ease-out",
              step.active
                ? "border-line-strong bg-subtle text-fg font-semibold"
                : step.done
                  ? "border-line bg-surface text-fg font-medium"
                  : "border-line bg-surface text-muted",
              step.onClick ? "cursor-pointer hover:border-line-strong hover:text-fg" : "",
            ].join(" ")}
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <span
              className={[
                "inline-flex items-center justify-center w-4 h-4 text-[10px] font-semibold rounded-full shrink-0",
                step.done
                  ? "bg-inverse text-on-inverse"
                  : step.active
                    ? "border border-line-strong text-fg"
                    : "border border-line text-muted",
              ].join(" ")}
            >
              {step.done ? <Check size={10} strokeWidth={2} /> : i + 1}
            </span>
            <span>{step.label}</span>
            {step.meta && (
              <span className="text-muted font-normal">({step.meta})</span>
            )}
          </span>
        );

        return (
          <li key={i} className="flex items-center gap-2">
            {step.onClick ? (
              <button type="button" onClick={step.onClick} className="text-left">
                {inner}
              </button>
            ) : (
              inner
            )}
            {i < steps.length - 1 && (
              <ChevronRight size={13} strokeWidth={1.5} className="text-muted hidden sm:inline" aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
