import { Moon, Sun } from 'lucide-react';
import { useUiStore } from '../../lib/store/useUiStore';
import { applyTheme } from '../../lib/store/theme';

/** Toggle tema Profiling VELA — tersinkron langsung dengan tema Workspace VELA */
export function ThemeToggle() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggle = () => {
    const next = isDark ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  const label = isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap';

  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={!isDark}
    >
      <span className="theme-icon" key={isDark ? 'dark' : 'light'}>
        {isDark ? <Sun size={18} /> : <Moon size={18} />}
      </span>
    </button>
  );
}
