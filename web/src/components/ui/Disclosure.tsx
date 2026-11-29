import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface DisclosureProps {
  label?: string;
  expandLabel?: string;
  collapseLabel?: string;
  defaultOpen?: boolean;
  /** Kunci opsional untuk mengingat status buka/tutup per halaman (design.md §7.3) */
  storageKey?: string;
  children: ReactNode;
}

/** Progressive disclosure monokrom sesuai design.md §7.3 */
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
      {label && <p className="text-sm text-fg-2 mb-1">{label}</p>}
      <button
        type="button"
        onClick={toggle}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-fg-2 hover:text-fg underline underline-offset-4 transition-colors duration-[120ms] ease-out cursor-pointer"
        aria-expanded={open}
      >
        <ChevronDown
          size={14}
          strokeWidth={1.5}
          className={`transition-transform duration-[180ms] ease-out ${open ? "rotate-180" : ""}`}
        />
        {open ? collapseLabel : expandLabel}
      </button>
      {open && <div className="mt-3 dora-panel-enter">{children}</div>}
    </div>
  );
}
