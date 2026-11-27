import { Menu } from "lucide-react";
import DatasetSwitcher from "../components/ui/DatasetSwitcher";
import ThemeToggle from "../components/ui/ThemeToggle";

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

/** Header atas dengan kontrol mobile, switcher dataset aktif, dan toggle tema */
export default function Header({ onOpenMobileMenu }: HeaderProps) {
  return (
    <header
      className="h-14 flex items-center justify-between gap-4 px-5 sm:px-8 lg:px-10 border-b border-line
        bg-surface shrink-0 sticky top-0 z-30 print:hidden"
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden text-fg-2 hover:text-fg p-1.5 border border-line cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Buka menu navigasi"
        >
          <Menu size={16} />
        </button>
        <span className="md:hidden text-sm font-semibold text-fg tracking-tight">
          DORA
        </span>
        <DatasetSwitcher />
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <ThemeToggle />
      </div>
    </header>
  );
}
