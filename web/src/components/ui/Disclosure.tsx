import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface DisclosureProps {
  label?: string;
  expandLabel?: string;
  collapseLabel?: string;
  children: ReactNode;
}

/** Expand/collapse detail interaktif dengan rotasi ikon halus */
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
        className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover transition-colors cursor-pointer"
        aria-expanded={open}
      >
        <ChevronDown
          size={14}
          className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
        {open ? collapseLabel : expandLabel}
      </button>
      {open && <div className="mt-3 animate-fade-in">{children}</div>}
    </div>
  );
}
