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

/** Tampilan kosong studio — kartu bersih dengan titik halus & CTA aksen */
export default function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center py-14 px-6 text-center gap-4 border border-dashed border-line bg-surface studio-dots"
      style={{ borderRadius: "var(--radius-lg)" }}
    >
      {icon && (
        <div
          className="w-12 h-12 flex items-center justify-center bg-accent-soft border border-accent-border text-accent"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          {icon}
        </div>
      )}
      <div className="flex flex-col gap-1.5 max-w-md">
        <p className="font-semibold text-base text-fg">{title}</p>
        {description && (
          <p className="text-sm text-muted leading-relaxed">{description}</p>
        )}
      </div>
      {action && (
        <Button variant="primary" size="sm" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
