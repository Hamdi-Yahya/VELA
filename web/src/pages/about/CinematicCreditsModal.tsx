import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles, X } from "lucide-react";

interface CreditSection {
  group: string;
  role: string;
  names: string[];
}

const VELA_CREDITS: {
  intro: string;
  presentation: string;
  app: string;
  tagline: string;
  project: string;
  sections: CreditSection[];
  thanks: string;
  closing: string;
  journeyThanks: string;
  footerStudio: string;
  footer: string;
} = {
  intro: "A Metriks Studio Production",
  presentation: "Mempersembahkan",
  app: "VELA",
  tagline: "Visual Exploration & Literature Assistant",
  project: "Sebuah Karya Riset & Rekayasa oleh Metriks Studio",
  sections: [
    {
      group: "Development Team",
      role: "Full Stack Developer",
      names: ["Abdul Muhis"],
    },
    {
      group: "Design Team",
      role: "UI/UX Design",
      names: ["Lyra Anindita Ferani", "Muchammad Soufwan Fauzi"],
    },
    {
      group: "Design & Web Engineering",
      role: "Design & Web Development",
      names: ["Ahmad Turmudi"],
    },
    {
      group: "Research & Analysis",
      role: "Analysis & Design",
      names: ["Muhammad Zaki Musyaffa"],
    },
    {
      group: "Academic Supervision",
      role: "Dosen Pembimbing",
      names: ["Rohmad Abidin, M.Kom."],
    },
  ],
  thanks:
    "Kepada seluruh kontributor yang mencurahkan gagasan, ketelitian metodologis, desain, dan dedikasi dalam membangun ekosistem riset ini.",
  closing: "Terima kasih telah menggunakan VELA.",
  journeyThanks: "Terima kasih telah menjadi bagian dari perjalanan riset kami.",
  footerStudio: "A Metriks Studio Production",
  footer: "© 2026 Metriks Studio. All rights reserved.",
};

interface CinematicCreditsModalProps {
  open: boolean;
  onClose: () => void;
}

/** Modal Kredit Sinematik VELA — setara credits_page.py Desktop dengan dukungan Reduce Motion, Pause, & Replay */
export default function CinematicCreditsModal({
  open,
  onClose,
}: CinematicCreditsModalProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );

  // Reset scroll & shortcut keyboard saat dibuka
  useEffect(() => {
    if (!open) return;
    setPaused(false);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // Animasi gulir sinematik halus via requestAnimationFrame
  useEffect(() => {
    if (!open || paused || reducedMotion) return;
    let rafId = 0;
    let lastTs = performance.now();
    const speedPxPerSec = 42;

    const tick = (now: number) => {
      const el = scrollRef.current;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (el) {
        const maxScroll = el.scrollHeight - el.clientHeight;
        if (el.scrollTop < maxScroll - 1) {
          el.scrollTop += speedPxPerSec * dt;
          rafId = requestAnimationFrame(tick);
        } else {
          setPaused(true);
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, paused, reducedMotion]);

  if (!open) return null;

  const handleReplay = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    setPaused(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col text-slate-100 select-none"
      style={{
        backgroundColor: "#080a16",
        backgroundImage:
          "radial-gradient(circle at 22% 18%, rgba(56, 189, 248, 0.14), transparent 46%), radial-gradient(circle at 78% 76%, rgba(249, 115, 22, 0.14), transparent 46%)",
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Kredit Sinematik VELA"
    >
      {/* Top gradient mask */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-24 z-10"
        style={{
          background:
            "linear-gradient(to bottom, #080a16 25%, rgba(8,10,22,0))",
        }}
      />

      {/* Tombol tutup sudut kanan atas */}
      <div className="fixed top-4 right-5 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/15 rounded-md transition-colors cursor-pointer"
        >
          <X size={14} />
          Lewati (Esc)
        </button>
      </div>

      {/* Scrollable Cinematic Stage */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-6"
        style={{ scrollbarWidth: "none" }}
      >
        <div
          className={[
            "max-w-xl mx-auto text-center space-y-16",
            reducedMotion ? "py-24" : "pt-[55vh] pb-[48vh]",
          ].join(" ")}
        >
          {/* Opening Production */}
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.35em] text-sky-300/80 font-medium">
              {VELA_CREDITS.intro}
            </p>
            <p className="text-xs tracking-[0.2em] uppercase text-slate-400">
              {VELA_CREDITS.presentation}
            </p>
          </div>

          {/* Logo & Brand */}
          <div className="space-y-4">
            <img
              src="/vela-brand-dark.png"
              alt="VELA"
              className="w-36 h-36 mx-auto object-contain drop-shadow-[0_0_24px_rgba(56,189,248,0.28)]"
            />
            <div className="space-y-1.5">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-[0.22em] text-white">
                {VELA_CREDITS.app}
              </h2>
              <p className="text-xs sm:text-sm tracking-wide text-slate-300">
                {VELA_CREDITS.tagline}
              </p>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              {VELA_CREDITS.project}
            </p>
          </div>

          {/* Dual Compass Divider */}
          <div className="flex items-center justify-center gap-3">
            <span className="h-px w-16 bg-gradient-to-r from-transparent to-sky-400/70" />
            <Sparkles size={14} className="text-orange-400" />
            <span className="h-px w-16 bg-gradient-to-l from-transparent to-orange-400/70" />
          </div>

          {/* Credit Sections */}
          <div className="space-y-12">
            {VELA_CREDITS.sections.map((sec) => (
              <div key={`${sec.group}-${sec.role}`} className="space-y-2">
                <p className="text-[10.5px] uppercase tracking-[0.28em] text-sky-400/85 font-semibold">
                  {sec.group}
                </p>
                <p className="text-xs text-slate-400">{sec.role}</p>
                <div className="space-y-1 pt-1">
                  {sec.names.map((name) => (
                    <p
                      key={name}
                      className="text-lg sm:text-xl font-semibold text-white tracking-wide"
                    >
                      {name}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Special Thanks & Closing */}
          <div className="space-y-6 pt-8">
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
              {VELA_CREDITS.thanks}
            </p>
            <div className="space-y-1.5 pt-4">
              <p className="text-base sm:text-lg font-semibold text-white">
                {VELA_CREDITS.closing}
              </p>
              <p className="text-xs text-orange-300/90">
                {VELA_CREDITS.journeyThanks}
              </p>
            </div>
            <div className="pt-8 space-y-1 text-[11px] text-slate-500">
              <p className="uppercase tracking-[0.22em]">
                {VELA_CREDITS.footerStudio}
              </p>
              <p>{VELA_CREDITS.footer}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom gradient mask & Floating Control Bar */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 h-28 z-10"
        style={{
          background:
            "linear-gradient(to top, #080a16 35%, rgba(8,10,22,0))",
        }}
      />

      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-900/85 border border-white/15 backdrop-blur-md text-xs">
        {!reducedMotion && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {paused ? <Play size={13} /> : <Pause size={13} />}
            {paused ? "Lanjutkan" : "Jeda"}
          </button>
        )}
        <button
          type="button"
          onClick={handleReplay}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <RotateCcw size={13} />
          Putar Ulang
        </button>
        <button
          type="button"
          onClick={() => setReducedMotion((r) => !r)}
          className={[
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer",
            reducedMotion
              ? "bg-sky-500/20 text-sky-300 border border-sky-400/30"
              : "text-slate-300 hover:text-white hover:bg-white/10",
          ].join(" ")}
        >
          {reducedMotion ? "Mode Statis: Aktif" : "Kurangi Gerakan"}
        </button>
      </div>
    </div>
  );
}
