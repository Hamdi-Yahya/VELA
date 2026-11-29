import type { ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Monitor, Sun, Moon, ChevronDown, Check } from "lucide-react";
import { useUiStore } from "../../lib/store/useUiStore";
import { applyTheme } from "../../lib/store/theme";
import type { Theme } from "../../lib/types.extra";

const OPTIONS: { value: Theme; label: string; icon: ReactNode }[] = [
  { value: "system", label: "Sistem", icon: <Monitor size={14} strokeWidth={1.5} /> },
  { value: "light", label: "Terang", icon: <Sun size={14} strokeWidth={1.5} /> },
  { value: "dark", label: "Gelap", icon: <Moon size={14} strokeWidth={1.5} /> },
];

/** Tombol toggle tema — Sistem / Terang / Gelap (design.md §5) */
export default function ThemeToggle() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const current = OPTIONS.find((o) => o.value === theme) ?? OPTIONS[0];

  const handleSelect = (t: Theme) => {
    setTheme(t);
    applyTheme(t);
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-line-strong transition-colors duration-[120ms] ease-out cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Ganti tema tampilan"
        >
          {current.icon}
          <span className="hidden sm:inline">{current.label}</span>
          <ChevronDown size={12} strokeWidth={1.5} className="hidden sm:inline" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[132px] bg-surface border border-line py-1 dora-panel-enter"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--popover-shadow)",
          }}
        >
          {OPTIONS.map((opt) => {
            const active = opt.value === theme;
            return (
              <DropdownMenu.Item
                key={opt.value}
                onClick={() => handleSelect(opt.value)}
                className={[
                  "flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer outline-none hover:bg-subtle",
                  active ? "text-fg font-semibold" : "text-fg-2",
                ].join(" ")}
              >
                <span className="inline-flex items-center gap-2">
                  {opt.icon}
                  {opt.label}
                </span>
                {active && <Check size={12} strokeWidth={1.5} />}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
