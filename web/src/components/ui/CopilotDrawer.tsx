import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Maximize2, Sparkles, X } from "lucide-react";
import TanyaVelaWorkspace from "../domain/TanyaVelaWorkspace";
import { useUiStore } from "../../lib/store/useUiStore";

/** Slide-over Copilot Drawer Tanya VELA — kurva Vaul/iOS halus (Ctrl+J dari seluruh modul) */
export default function CopilotDrawer() {
  const open = useUiStore((s) => s.copilotOpen);
  const setOpen = useUiStore((s) => s.setCopilotOpen);
  const toggleCopilot = useUiStore((s) => s.toggleCopilot);
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggleCopilot();
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen, toggleCopilot]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 print:hidden">
      <div
        className="fixed inset-0 bg-inverse/40 backdrop-blur-[2px] vela-dialog-overlay"
        onClick={() => setOpen(false)}
        aria-hidden
      />

      <aside
        className="fixed inset-y-0 right-0 w-full max-w-[448px] bg-surface border-l border-line flex flex-col z-10 vela-drawer-right overscroll-contain"
        style={{ boxShadow: "var(--popover-shadow)" }}
        aria-label="Panel Asisten Tanya VELA"
      >
        <div className="h-14 px-4 border-b border-line flex items-center justify-between gap-2 shrink-0 bg-surface">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 flex items-center justify-center bg-empiris-bg border border-empiris-border text-empiris shrink-0"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <Sparkles size={14} strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-fg font-display leading-tight">
                Tanya VELA
              </p>
              <p className="text-[11px] text-muted truncate">
                Copilot Analisis &amp; Literatur (Ctrl+J)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate("/tanya-vela");
              }}
              className="vela-pressable p-1.5 text-muted hover:text-fg hover:bg-subtle cursor-pointer"
              style={{ borderRadius: "var(--radius-xs)" }}
              title="Buka halaman penuh Tanya VELA"
              aria-label="Buka halaman penuh Tanya VELA"
            >
              <Maximize2 size={14} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="vela-pressable p-1.5 text-muted hover:text-fg hover:bg-subtle cursor-pointer"
              style={{ borderRadius: "var(--radius-xs)" }}
              title="Tutup panel"
              aria-label="Tutup panel Tanya VELA"
            >
              <X size={15} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col">
          <TanyaVelaWorkspace compact />
        </div>
      </aside>
    </div>
  );
}
