import { useEffect, useRef, useState, type ReactNode } from "react";
import * as RadixTabs from "@radix-ui/react-tabs";

export interface TabItem {
  value: string;
  label: string;
  badge?: string | number;
  content: ReactNode;
}

interface TabsProps {
  items: TabItem[];
  value: string;
  onValueChange: (v: string) => void;
  compass?: "empiris" | "literatur" | "neutral";
}

/**
 * Tab navigasi VELA dengan garis indikator aktif hardware-accelerated (transform translate3d)
 * dan dukungan badge jumlah. Di bawah 768px (<md) berubah menjadi <select>.
 */
export default function Tabs({
  items,
  value,
  onValueChange,
  compass = "empiris",
}: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    top: number;
  } | null>(null);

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

  const indicatorColor =
    compass === "literatur"
      ? "bg-literatur-vivid"
      : compass === "empiris"
        ? "bg-empiris-vivid"
        : "bg-line-strong";

  const activeBadgeTone =
    compass === "literatur"
      ? "group-data-[state=active]:bg-literatur-bg group-data-[state=active]:text-literatur group-data-[state=active]:border-literatur-border"
      : compass === "empiris"
        ? "group-data-[state=active]:bg-empiris-bg group-data-[state=active]:text-empiris group-data-[state=active]:border-empiris-border"
        : "group-data-[state=active]:bg-subtle group-data-[state=active]:text-fg";

  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange}>
      {/* Mobile & tablet kecil (<768px): select */}
      <div className="md:hidden mb-5">
        <select
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          className="w-full border border-line bg-surface text-fg text-sm px-3 py-2.5 focus:outline-none focus:border-empiris-vivid focus:shadow-[var(--focus-ring)] transition-[border-color,box-shadow] duration-[130ms]"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Pilih tab"
        >
          {items.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
              {t.badge !== undefined ? ` (${t.badge})` : ""}
            </option>
          ))}
        </select>
      </div>

      {/* Desktop (>=768px): tab bar presisi */}
      <RadixTabs.List
        ref={listRef}
        className="hidden md:flex relative flex-wrap gap-x-1 gap-y-0.5 border-b border-line mb-6"
        aria-label="Tab navigasi"
      >
        {items.map((t) => (
          <RadixTabs.Trigger
            key={t.value}
            value={t.value}
            className={[
              "group relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] font-medium transition-colors duration-[120ms] ease-out cursor-pointer whitespace-nowrap shrink-0",
              "text-muted hover:text-fg",
              "data-[state=active]:text-fg data-[state=active]:font-semibold",
            ].join(" ")}
          >
            <span>{t.label}</span>
            {t.badge !== undefined && (
              <span
                className={`text-[10.5px] font-semibold tabular-nums px-1.5 py-[2px] bg-subtle border border-line text-muted leading-none transition-colors duration-[120ms] ${activeBadgeTone}`}
                style={{ borderRadius: 999 }}
              >
                {t.badge}
              </span>
            )}
          </RadixTabs.Trigger>
        ))}

        {indicator && (
          <span
            aria-hidden
            className={`pointer-events-none absolute top-0 left-0 h-[2px] rounded-full transition-[transform,width] duration-[200ms] ease-out ${indicatorColor}`}
            style={{
              transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
              width: indicator.width,
            }}
          />
        )}
      </RadixTabs.List>

      {items.map((t) => (
        <RadixTabs.Content
          key={t.value}
          value={t.value}
          className="focus:outline-none vela-panel-enter"
        >
          {t.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
