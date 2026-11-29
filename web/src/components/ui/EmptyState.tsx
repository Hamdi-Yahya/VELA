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

/** State kosong editorial VELA dengan ikon terbingkai & ajakan aksi jelas */
export default function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center py-14 px-6 text-center gap-3.5 border border-dashed border-line bg-surface"
      style={{
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--card-shadow)",
      }}
    >
      {icon && (
        <div
          className="w-12 h-12 flex items-center justify-center bg-subtle border border-line text-fg-2"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          {icon}
        </div>
      )}
      <div className="flex flex-col gap-1.5 max-w-md">
        <p className="vela-heading font-semibold text-base text-fg">{title}</p>
        {description && (
          <p className="text-[13.5px] text-muted leading-relaxed">
            {description}
          </p>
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
