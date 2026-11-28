import { useEffect, useRef, useState, type ReactNode } from "react";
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
 * Tab interaktif dengan indikator aktif sliding yang mulus.
 * Di mobile (<640px) tampilkan <select> menggantikan tab row.
 */
export default function Tabs({ items, value, onValueChange }: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; top: number } | null>(
    null
  );

  useEffect(() => {
    const update = () => {
      const list = listRef.current;
      if (!list) return;
      const activeEl = list.querySelector<HTMLElement>('[data-state="active"]');
      if (!activeEl) return;
      setIndicator({
        left: activeEl.offsetLeft,
        width: activeEl.offsetWidth,
        top: activeEl.offsetTop + activeEl.offsetHeight - 2,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [value, items.length]);

  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange}>
      {/* Mobile: dropdown */}
      <div className="sm:hidden mb-4">
        <select
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          className="w-full border border-line bg-surface text-fg text-sm px-3 py-2.5 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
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

      {/* Desktop: tab row dengan sliding accent indicator */}
      <RadixTabs.List
        ref={listRef}
        className="hidden sm:flex relative flex-wrap gap-1 border-b border-line mb-6 pb-0.5"
        aria-label="Tab navigasi"
      >
        {items.map((t) => (
          <RadixTabs.Trigger
            key={t.value}
            value={t.value}
            className={[
              "relative px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-t-md",
              "text-muted hover:text-fg hover:bg-subtle/70",
              "data-[state=active]:text-accent data-[state=active]:font-semibold data-[state=active]:bg-accent-soft/45",
              "focus-visible:outline-2 focus-visible:outline-accent",
            ].join(" ")}
          >
            {t.label}
          </RadixTabs.Trigger>
        ))}

        {indicator && (
          <span
            aria-hidden
            className="pointer-events-none absolute h-[2px] bg-accent rounded-full transition-all duration-200 ease-out"
            style={{
              left: indicator.left,
              width: indicator.width,
              top: indicator.top,
            }}
          />
        )}
      </RadixTabs.List>

      {items.map((t) => (
        <RadixTabs.Content
          key={t.value}
          value={t.value}
          className="focus:outline-none animate-fade-in"
        >
          {t.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
