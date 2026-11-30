import type { Theme } from "../types.extra";

/** Terapkan tema ke <html> (.dark + data-theme) dan simpan ke localStorage */
export function applyTheme(theme: Theme): void {
  const dark =
    theme === "dark" ||
    (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  try {
    localStorage.setItem("dora-theme", theme);
  } catch {}
}

/** Pasang listener sistem — dipanggil sekali saat inisialisasi */
export function watchSystemTheme(onToggle: () => void): () => void {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", onToggle);
  return () => mq.removeEventListener("change", onToggle);
}

