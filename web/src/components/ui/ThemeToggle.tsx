import type { ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Monitor, Sun, Moon, ChevronDown, Check } from "lucide-react";
import { useUiStore } from "../../lib/store/useUiStore";
import { applyTheme } from "../../lib/store/theme";
import type { Theme } from "../../lib/types.extra";

const OPTIONS: { value: Theme; label: string; icon: ReactNode }[] = [
  { value: "system", label: "Sistem", icon: <Monitor size={14} /> },
  { value: "light", label: "Terang", icon: <Sun size={14} /> },
  { value: "dark", label: "Gelap", icon: <Moon size={14} /> },
];

/** Tombol toggle tema — tiga pilihan: sistem / terang / gelap */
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-line-hover transition-all cursor-pointer active:scale-[0.98]"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Ganti tema tampilan"
        >
          <span className="text-muted">{current.icon}</span>
          <span className="hidden sm:inline font-medium">{current.label}</span>
          <ChevronDown size={12} className="text-muted" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[140px] bg-surface-elevated border border-line p-1 animate-popover-in"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--shadow-md)",
          }}
        >
          {OPTIONS.map((opt) => {
            const active = opt.value === theme;
            return (
              <DropdownMenu.Item
                key={opt.value}
                onClick={() => handleSelect(opt.value)}
                className={[
                  "flex items-center justify-between gap-2 px-2.5 py-2 text-xs cursor-pointer outline-none transition-colors",
                  active
                    ? "bg-accent-soft text-accent font-semibold"
                    : "text-fg-2 hover:bg-subtle hover:text-fg",
                ].join(" ")}
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <span className="inline-flex items-center gap-2">
                  {opt.icon}
                  {opt.label}
                </span>
                {active && <Check size={12} />}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
