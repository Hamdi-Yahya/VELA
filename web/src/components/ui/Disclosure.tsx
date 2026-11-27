import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

interface DisclosureProps {
  label?: string;
  expandLabel?: string;
  collapseLabel?: string;
  children: ReactNode;
}

/** Expand/collapse detail — "Lihat detail" / "Sembunyikan detail" */
export default function Disclosure({
  label,
  expandLabel = "Lihat detail",
  collapseLabel = "Sembunyikan",
  children,
}: DisclosureProps) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {label && <p className="text-sm text-fg-2 mb-1">{label}</p>}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg transition-colors"
      >
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        {open ? collapseLabel : expandLabel}
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}
