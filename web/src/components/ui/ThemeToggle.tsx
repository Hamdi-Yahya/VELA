import type { ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Monitor, Sun, Moon, Check } from "lucide-react";
import { useUiStore } from "../../lib/store/useUiStore";
import { applyTheme } from "../../lib/store/theme";
import type { Theme } from "../../lib/types.extra";

const OPTIONS: { value: Theme; label: string; icon: ReactNode }[] = [
  { value: "system", label: "Sistem", icon: <Monitor size={14} strokeWidth={1.6} /> },
  { value: "light", label: "Terang", icon: <Sun size={14} strokeWidth={1.6} /> },
  { value: "dark", label: "Gelap", icon: <Moon size={14} strokeWidth={1.6} /> },
];

/** Tombol toggle tema VELA berbentuk lingkaran presisi sesuai desain Figcraft */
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
          className="vela-pressable inline-flex items-center justify-center w-9 h-9 text-fg-2 hover:text-fg bg-subtle hover:bg-subtle/80 border border-line cursor-pointer rounded-full"
          aria-label={`Ganti tema tampilan (${current.label})`}
          title={`Tema: ${current.label}`}
        >
          {current.icon}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[144px] bg-surface border border-line p-1.5 vela-popover-content"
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
                  "flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs cursor-pointer outline-none transition-colors",
                  active
                    ? "bg-empiris-bg/70 text-fg font-semibold"
                    : "text-fg-2 hover:bg-subtle hover:text-fg",
                ].join(" ")}
                style={{ borderRadius: "var(--radius-xs)" }}
              >
                <span className="inline-flex items-center gap-2">
                  <span className={active ? "text-empiris" : "text-muted"}>
                    {opt.icon}
                  </span>
                  {opt.label}
                </span>
                {active && <Check size={12} strokeWidth={1.9} className="text-empiris" />}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
