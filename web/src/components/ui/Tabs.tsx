import type { ReactNode } from "react";
import * as RadixTabs from "@radix-ui/react-tabs";

export interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
}

interface TabsProps {
  items: TabItem[];
  value: string;
  onValueChange: (v: string) => void;
}

/**
 * Tab dengan garis bawah 2px pada tab aktif.
 * Di mobile (<640px) tampilkan <select> menggantikan tab row.
 */
export default function Tabs({ items, value, onValueChange }: TabsProps) {
  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange}>
      {/* Mobile: dropdown */}
      <div className="sm:hidden mb-4">
        <select
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          className="w-full border border-line bg-surface text-fg text-sm px-3 py-2 focus:outline-none focus:border-line-strong"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Pilih tab"
        >
          {items.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {/* Desktop: tab row — wrap gracefully without horizontal scrollbar */}
      <RadixTabs.List
        className="hidden sm:flex flex-wrap gap-x-1 gap-y-0.5 border-b border-line mb-6"
        aria-label="Tab navigasi"
      >
        {items.map((t) => (
          <RadixTabs.Trigger
            key={t.value}
            value={t.value}
            className={[
              "px-3 py-2 text-[13px] font-medium -mb-px border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
              "text-muted hover:text-fg",
              "data-[state=active]:border-line-strong data-[state=active]:text-fg",
              "data-[state=inactive]:border-transparent",
            ].join(" ")}
          >
            {t.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>

      {items.map((t) => (
        <RadixTabs.Content key={t.value} value={t.value}>
          {t.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
