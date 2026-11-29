import { Check, ArrowRight } from "lucide-react";

export interface StepItem {
  label: string;
  done?: boolean;
  active?: boolean;
  compass?: "empiris" | "literatur";
  meta?: string;
  onClick?: () => void;
}

/** Stepper alur kerja VELA — kartu tahap terkalibrasi lintas Kompas Empiris & Literatur */
export default function StepIndicator({ steps }: { steps: StepItem[] }) {
  return (
    <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
      {steps.map((step, i) => {
        const compass = step.compass ?? (i < 3 ? "empiris" : "literatur");
        const activeRing =
          compass === "literatur"
            ? "border-literatur-border bg-literatur-bg/70 text-fg"
            : "border-empiris-border bg-empiris-bg/70 text-fg";
        const badgeStyle = step.done
          ? compass === "literatur"
            ? "bg-literatur-vivid text-white"
            : "bg-empiris-vivid text-white"
          : step.active
            ? compass === "literatur"
              ? "border-[1.5px] border-literatur text-literatur bg-surface font-bold"
              : "border-[1.5px] border-empiris text-empiris bg-surface font-bold"
            : "border border-line text-muted bg-subtle";

        const inner = (
          <span
            className={[
              "flex items-center justify-between gap-2.5 w-full px-3 py-2.5 border transition-[background-color,border-color,color,box-shadow] duration-[150ms] ease-out",
              step.active
                ? `${activeRing} font-semibold`
                : step.done
                  ? "border-line bg-surface text-fg font-medium"
                  : "border-line bg-surface/70 text-muted",
              step.onClick
                ? "cursor-pointer [@media(hover:hover)]:hover:border-fg/30 [@media(hover:hover)]:hover:text-fg group"
                : "",
            ].join(" ")}
            style={{
              borderRadius: "var(--radius-sm)",
              boxShadow: step.active || step.done ? "var(--card-shadow)" : undefined,
            }}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span
                className={[
                  "inline-flex items-center justify-center w-5 h-5 text-[11px] font-semibold rounded-full shrink-0 tabular-nums",
                  badgeStyle,
                ].join(" ")}
              >
                {step.done ? <Check size={11} strokeWidth={2.5} /> : i + 1}
              </span>
              <span className="flex flex-col min-w-0">
                <span className="truncate leading-tight">{step.label.trim()}</span>
                {step.meta && (
                  <span className="text-[11px] text-muted font-normal truncate mt-0.5 tabular-nums">
                    {step.meta}
                  </span>
                )}
              </span>
            </span>

            {step.onClick && (
              <ArrowRight
                size={13}
                strokeWidth={1.6}
                className="text-muted group-hover:text-fg group-hover:translate-x-0.5 transition-[transform,color] duration-[140ms] ease-out shrink-0"
                aria-hidden
              />
            )}
          </span>
        );

        return (
          <li key={i} className="min-w-0">
            {step.onClick ? (
              <button
                type="button"
                onClick={step.onClick}
                className="vela-pressable w-full text-left"
              >
                {inner}
              </button>
            ) : (
              inner
            )}
          </li>
        );
      })}
    </ol>
  );
}
