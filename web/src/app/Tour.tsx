import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Compass, X } from "lucide-react";
import Button from "../components/ui/Button";
import { useUiStore } from "../lib/store/useUiStore";

interface TourStep {
  selector: string;
  compass: "empiris" | "literatur";
  overline: string;
  title: string;
  body: string;
  ensureRoute?: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="dropzone"]',
    compass: "empiris",
    overline: "Langkah 1 dari 4 · Impor Data",
    title: "Unggah CSV, Excel, TSV, atau JSON",
    body: "Seret file dataset kamu ke area ini atau klik Coba data contoh. VELA otomatis mengenali sheet Excel maupun pemisah titik-koma sebelum menganalisis.",
    ensureRoute: "/",
  },
  {
    selector: '[data-tour="sidebar"]',
    compass: "literatur",
    overline: "Langkah 2 dari 4 · Dua Kompas Riset",
    title: "Eksplorasi Empiris & Literatur Ilmiah",
    body: "Navigasi dibagi menjadi dua kompas: Eksplorasi Empiris (Data, Analisis 4 Pilar, ML, Vision) dan Eksplorasi Literatur (Pustaka SINTA/Scopus, Research Gap, Laporan).",
  },
  {
    selector: '[data-tour="project-switcher"]',
    compass: "empiris",
    overline: "Langkah 3 dari 4 · Manajemen Proyek",
    title: "Simpan & Pulihkan Sesi Riset (.vela.json)",
    body: "Gunakan tombol Proyek di header kapan saja untuk menyimpan seluruh hasil analisis, model ML, dan daftar paper ke browser atau mengekspornya ke file .vela.json.",
  },
  {
    selector: '[data-tour="quick-search"]',
    compass: "empiris",
    overline: "Langkah 4 dari 4 · Pintasan Cepat",
    title: "Command Palette (Ctrl + K)",
    body: "Tekan Ctrl+K dari halaman mana pun untuk melompat antar modul, menjalankan pembersihan cepat, mengganti tema, atau memuat data contoh dalam hitungan detik.",
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Tur Interaktif 4 Langkah VELA — Spotlight nyata dengan fallback kartu tengah di layar kecil */
export default function Tour() {
  const open = useUiStore((s) => s.tourOpen);
  const closeTour = useUiStore((s) => s.closeTour);
  const navigate = useNavigate();
  const location = useLocation();

  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  const step = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  useEffect(() => {
    if (!open) return;
    if (step.ensureRoute && location.pathname !== step.ensureRoute) {
      navigate(step.ensureRoute);
    }
  }, [open, step.ensureRoute, location.pathname, navigate]);

  useEffect(() => {
    if (!open) return;

    const measure = () => {
      const el = document.querySelector<HTMLElement>(step.selector);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        setRect(null);
        return;
      }
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      setRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    const t = setTimeout(measure, 90);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, step.selector, location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTour();
      if (e.key === "ArrowRight" && stepIdx < TOUR_STEPS.length - 1)
        setStepIdx((i) => i + 1);
      if (e.key === "ArrowLeft" && stepIdx > 0) setStepIdx((i) => i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, stepIdx, closeTour]);

  if (!open) return null;

  // Hitung posisi kartu popover agar tidak keluar layar
  const cardWidth = 360;
  let popoverStyle: React.CSSProperties = {
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
  };

  if (rect && window.innerWidth >= 768) {
    const spaceBelow = window.innerHeight - (rect.top + rect.height);
    const spaceRight = window.innerWidth - (rect.left + rect.width);

    if (rect.width < 300 && spaceRight > cardWidth + 32) {
      // Elemen vertikal seperti Sidebar: taruh di sebelah kanan
      popoverStyle = {
        top: Math.max(16, Math.min(rect.top + 24, window.innerHeight - 260)),
        left: rect.left + rect.width + 16,
      };
    } else if (spaceBelow >= 230) {
      popoverStyle = {
        top: rect.top + rect.height + 14,
        left: Math.max(
          16,
          Math.min(rect.left, window.innerWidth - cardWidth - 16)
        ),
      };
    } else {
      popoverStyle = {
        top: Math.max(16, rect.top - 220),
        left: Math.max(
          16,
          Math.min(rect.left, window.innerWidth - cardWidth - 16)
        ),
      };
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Tur pengenalan VELA"
    >
      {/* Latar redup */}
      <div
        className="fixed inset-0 bg-slate-950/55 transition-opacity"
        onClick={closeTour}
        aria-hidden
      />

      {/* Kotak Sorot Elemen (Spotlight Ring) */}
      {rect && (
        <div
          aria-hidden
          className="fixed pointer-events-none border-2 border-empiris-vivid transition-all duration-200"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            borderRadius: "var(--radius-md)",
            boxShadow: "0 0 0 4px rgba(34, 184, 255, 0.2)",
          }}
        />
      )}

      {/* Kartu Penjelasan Langkah */}
      <div
        className="fixed w-[calc(100vw-2rem)] max-w-[360px] bg-surface border border-line p-5 space-y-4 vela-panel-enter"
        style={{
          ...popoverStyle,
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--popover-shadow)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className={[
              "inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider",
              step.compass === "literatur" ? "text-literatur" : "text-empiris",
            ].join(" ")}
          >
            <Compass size={13} strokeWidth={1.75} />
            {step.overline}
          </span>
          <button
            type="button"
            onClick={closeTour}
            className="text-muted hover:text-fg p-0.5 cursor-pointer"
            aria-label="Tutup tur"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-fg font-display">
            {step.title}
          </h2>
          <p className="text-xs text-fg-2 leading-relaxed">{step.body}</p>
        </div>

        {/* Indikator titik langkah */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-line">
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Ke langkah ${idx + 1}`}
                className={[
                  "h-1.5 rounded-full transition-all cursor-pointer",
                  idx === stepIdx
                    ? "w-5 bg-empiris-vivid"
                    : "w-1.5 bg-line hover:bg-muted",
                ].join(" ")}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <Button
                variant="ghost"
                size="sm"
                icon={<ArrowLeft size={12} />}
                onClick={() => setStepIdx((i) => i - 1)}
              >
                Kembali
              </Button>
            )}
            {stepIdx < TOUR_STEPS.length - 1 ? (
              <Button
                variant="primary"
                size="sm"
                icon={<ArrowRight size={12} />}
                onClick={() => setStepIdx((i) => i + 1)}
              >
                Lanjut
              </Button>
            ) : (
              <Button
                variant="empiris"
                size="sm"
                icon={<Check size={12} />}
                onClick={closeTour}
              >
                Selesai
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
