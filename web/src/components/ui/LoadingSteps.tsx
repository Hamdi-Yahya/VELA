import type { ReactNode } from "react";
import { CheckCircle2, Circle, Loader2, AlertCircle } from "lucide-react";

type StepStatus = "pending" | "active" | "done" | "error";

export interface LoadingStep {
  label: string;
  status: StepStatus;
  detail?: string;
}

const ICONS: Record<StepStatus, ReactNode> = {
  pending: <Circle size={15} strokeWidth={1.5} className="text-muted" />,
  active: <Loader2 size={15} strokeWidth={1.5} className="text-fg animate-spin" />,
  done: <CheckCircle2 size={15} strokeWidth={1.5} className="text-good" />,
  error: <AlertCircle size={15} strokeWidth={1.5} className="text-critical" />,
};

/** Daftar langkah proses nyata sesuai design.md §1.1 & §7.5 */
export default function LoadingSteps({ steps }: { steps: LoadingStep[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span className="mt-0.5 shrink-0">{ICONS[step.status]}</span>
          <div>
            <p
              className={[
                "text-[13px]",
                step.status === "active"
                  ? "font-semibold text-fg"
                  : step.status === "error"
                    ? "text-critical"
                    : "text-fg-2",
              ].join(" ")}
            >
              {step.label}
            </p>
            {step.detail && (
              <p className="text-xs text-muted mt-0.5">{step.detail}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
