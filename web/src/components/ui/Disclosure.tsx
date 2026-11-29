import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface DisclosureProps {
  label?: string;
  expandLabel?: string;
  collapseLabel?: string;
  defaultOpen?: boolean;
  storageKey?: string;
  children: ReactNode;
}

/** Progressive disclosure presisi VELA dengan chevron animasi halus */
export default function Disclosure({
  label,
  expandLabel = "Lihat angka lengkap",
  collapseLabel = "Sembunyikan",
  defaultOpen = false,
  storageKey,
  children,
}: DisclosureProps) {
  const [open, setOpen] = useState<boolean>(() => {
    if (!storageKey) return defaultOpen;
    try {
      const saved = localStorage.getItem(`dora-disc-${storageKey}`);
      if (saved === "1") return true;
      if (saved === "0") return false;
    } catch {
      // Abaikan
    }
    return defaultOpen;
  });

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (storageKey) {
        try {
          localStorage.setItem(`dora-disc-${storageKey}`, next ? "1" : "0");
        } catch {
          // Abaikan
        }
      }
      return next;
    });
  };

  return (
    <div>
      {label && <p className="text-sm text-fg-2 mb-1.5">{label}</p>}
      <button
        type="button"
        onClick={toggle}
        className="vela-pressable inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12.5px] font-medium text-fg-2 hover:text-fg bg-subtle/70 hover:bg-subtle border border-line cursor-pointer"
        style={{ borderRadius: "var(--radius-sm)" }}
        aria-expanded={open}
      >
        <ChevronDown
          size={14}
          strokeWidth={1.7}
          className={`transition-transform duration-[180ms] ease-out text-muted ${open ? "rotate-180" : ""}`}
        />
        <span>{open ? collapseLabel : expandLabel}</span>
      </button>
      {open && <div className="mt-3.5 vela-panel-enter">{children}</div>}
    </div>
  );
}
