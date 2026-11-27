import type { ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Monitor, Sun, Moon, ChevronDown } from "lucide-react";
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-muted hover:text-fg
            border border-line hover:border-fg-2 transition-colors"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Ganti tema"
        >
          {current.icon}
          <span className="hidden sm:inline">{current.label}</span>
          <ChevronDown size={12} />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[120px] bg-surface border border-line py-1"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          {OPTIONS.map((opt) => (
            <DropdownMenu.Item
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              className={[
                "flex items-center gap-2 px-3 py-2 text-xs cursor-pointer outline-none",
                "hover:bg-subtle",
                opt.value === theme ? "text-fg font-medium" : "text-fg-2",
              ].join(" ")}
            >
              {opt.icon}
              {opt.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
