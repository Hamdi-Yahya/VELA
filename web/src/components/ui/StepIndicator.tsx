import { Check } from "lucide-react";

export interface StepItem {
  label: string;
  done?: boolean;
  active?: boolean;
  meta?: string;
  onClick?: () => void;
}

/** Indikator alur kerja bertahap (mis. 4 langkah DORA) */
export default function StepIndicator({ steps }: { steps: StepItem[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
      {steps.map((step, i) => {
        const inner = (
          <span
            className={[
              "inline-flex items-center gap-1.5 px-2.5 py-1.5 border transition-colors",
              step.active
                ? "border-line-strong bg-subtle text-fg font-medium"
                : step.done
                  ? "border-line bg-surface text-fg"
                  : "border-line bg-surface text-muted",
              step.onClick ? "cursor-pointer hover:border-fg-2" : "",
            ].join(" ")}
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <span
              className={[
                "inline-flex items-center justify-center w-4 h-4 text-[10px] font-semibold shrink-0",
                step.done
                  ? "bg-inverse text-on-inverse"
                  : "border border-current",
              ].join(" ")}
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {step.done ? <Check size={10} /> : i + 1}
            </span>
            <span>{step.label}</span>
            {step.meta && (
              <span className="text-muted font-normal">({step.meta})</span>
            )}
          </span>
        );

        return (
          <li key={i} className="flex items-center gap-2 sm:gap-3">
            {step.onClick ? (
              <button type="button" onClick={step.onClick} className="text-left">
                {inner}
              </button>
            ) : (
              inner
            )}
            {i < steps.length - 1 && (
              <span className="text-muted hidden sm:inline" aria-hidden>
                →
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

