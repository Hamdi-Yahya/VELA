import type { ReactNode } from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import Button from "./Button";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Lebar konten — default 'md' */
  size?: "sm" | "md" | "lg";
}

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

export function Dialog({ open, onClose, title, description, children, size = "md" }: DialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-inverse/40" />
        <RadixDialog.Content
          className={[
            "fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
            "w-[calc(100%-2rem)] bg-surface border border-line",
            "focus:outline-none",
            SIZES[size],
          ].join(" ")}
          style={{ borderRadius: "var(--radius-lg)" }}
          aria-describedby={description ? "dialog-desc" : undefined}
        >
          <div className="flex items-start justify-between gap-4 p-5 border-b border-line">
            <RadixDialog.Title className="font-semibold text-fg">
              {title}
            </RadixDialog.Title>
            <RadixDialog.Close asChild>
              <button
                className="text-muted hover:text-fg transition-colors mt-0.5"
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </RadixDialog.Close>
          </div>

          {description && (
            <p id="dialog-desc" className="px-5 pt-3 text-sm text-fg-2">
              {description}
            </p>
          )}

          <div className="p-5">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  dangerous?: boolean;
}

/** Dialog konfirmasi aksi destruktif */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Konfirmasi",
  cancelLabel = "Batal",
  loading,
  dangerous,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm text-fg-2 mb-5">{description}</p>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          variant={dangerous ? "danger-outline" : "primary"}
          size="sm"
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
