import type { ReactNode } from "react";
import Button from "./Button";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

/** State kosong monokrom sesuai design.md §7.5 */
export default function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3 border border-line bg-surface"
      style={{ borderRadius: "var(--radius-md)" }}
    >
      {icon && <div className="text-muted">{icon}</div>}
      <div className="flex flex-col gap-1 max-w-md">
        <p className="font-semibold text-base text-fg">{title}</p>
        {description && (
          <p className="text-[14px] text-muted leading-relaxed">{description}</p>
        )}
      </div>
      {action && (
        <div className="pt-1">
          <Button variant="primary" size="sm" onClick={action.onClick}>
            {action.label}
          </Button>
        </div>
      )}
    </div>
  );
}
