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
  size?: "sm" | "md" | "lg";
}

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

/** Dialog presisi VELA — centered scale(0.96)->1 entrance, overscroll-contain, & shadow berlapis */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
}: DialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-inverse/45 backdrop-blur-[2px] vela-dialog-overlay" />
        <RadixDialog.Content
          className={[
            "fixed z-50 top-1/2 left-1/2 w-[calc(100%-2rem)] bg-surface border border-line overflow-hidden focus:outline-none vela-dialog-content",
            SIZES[size],
          ].join(" ")}
          style={{
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--popover-shadow)",
          }}
          aria-describedby={description ? "dialog-desc" : undefined}
        >
          <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-line bg-surface">
            <div className="min-w-0">
              <RadixDialog.Title className="vela-heading font-semibold text-base text-fg">
                {title}
              </RadixDialog.Title>
              {description && (
                <p id="dialog-desc" className="text-[13px] text-muted mt-0.5 leading-snug">
                  {description}
                </p>
              )}
            </div>
            <RadixDialog.Close asChild>
              <button
                type="button"
                className="vela-pressable text-muted hover:text-fg hover:bg-subtle p-1.5 cursor-pointer shrink-0"
                style={{ borderRadius: "var(--radius-xs)" }}
                aria-label="Tutup dialog"
              >
                <X size={16} strokeWidth={1.6} />
              </button>
            </RadixDialog.Close>
          </div>

          <div className="p-5 max-h-[75vh] overflow-y-auto overscroll-contain">
            {children}
          </div>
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

/** Dialog konfirmasi aksi berisiko */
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
      <p className="text-[13.5px] text-fg-2 mb-5 leading-relaxed">{description}</p>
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
