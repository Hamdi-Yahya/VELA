import type { ReactNode } from "react";
import { CheckCircle, Circle, Loader } from "lucide-react";

type StepStatus = "pending" | "active" | "done" | "error";

export interface LoadingStep {
  label: string;
  status: StepStatus;
  detail?: string;
}

const ICONS: Record<StepStatus, ReactNode> = {
  pending: <Circle size={15} className="text-muted" />,
  active: <Loader size={15} className="text-fg animate-spin" />,
  done: <CheckCircle size={15} className="text-good" />,
  error: <Circle size={15} className="text-critical" />,
};

/** Daftar langkah proses dengan status masing-masing */
export default function LoadingSteps({ steps }: { steps: LoadingStep[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span className="mt-0.5 shrink-0">{ICONS[step.status]}</span>
          <div>
            <p
              className={[
                "text-sm",
                step.status === "active" ? "font-medium text-fg" : "text-fg-2",
                step.status === "error" ? "text-critical" : "",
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
