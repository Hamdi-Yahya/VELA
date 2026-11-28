import { Check, ChevronRight } from "lucide-react";

export interface StepItem {
  label: string;
  done?: boolean;
  active?: boolean;
  meta?: string;
  onClick?: () => void;
}

/** Indikator alur kerja bertahap interaktif (mis. 4 langkah DORA) */
export default function StepIndicator({ steps }: { steps: StepItem[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-2 text-xs">
      {steps.map((step, i) => {
        const inner = (
          <span
            className={[
              "inline-flex items-center gap-2 px-3 py-1.5 border transition-all",
              step.active
                ? "border-accent-border bg-accent-soft text-accent font-semibold shadow-[var(--shadow-xs)]"
                : step.done
                  ? "border-good-border bg-good-bg/55 text-fg font-medium"
                  : "border-line bg-surface text-muted",
              step.onClick
                ? "cursor-pointer hover:border-accent hover:text-fg active:scale-[0.98]"
                : "",
            ].join(" ")}
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <span
              className={[
                "inline-flex items-center justify-center w-4 h-4 text-[10px] font-bold rounded-full shrink-0",
                step.done
                  ? "bg-good text-white"
                  : step.active
                    ? "bg-accent text-accent-fg"
                    : "border border-current",
              ].join(" ")}
            >
              {step.done ? <Check size={10} strokeWidth={2.5} /> : i + 1}
            </span>
            <span>{step.label}</span>
            {step.meta && (
              <span className="text-[11px] text-muted font-normal">
                · {step.meta}
              </span>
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
              <ChevronRight size={13} className="text-muted/60 hidden sm:inline" aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
