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

/** Tampilan kosong — icon + judul + deskripsi + tombol aksi opsional */
export default function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center gap-4">
      {icon && <div className="text-muted">{icon}</div>}
      <div className="flex flex-col gap-1.5">
        <p className="font-semibold text-fg">{title}</p>
        {description && <p className="text-sm text-muted max-w-xs">{description}</p>}
      </div>
      {action && (
        <Button variant="secondary" size="sm" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
