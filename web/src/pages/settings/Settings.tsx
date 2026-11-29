import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Volume2,
  VolumeX,
  Play,
  Square,
  Sliders,
  Sun,
  Moon,
  Monitor,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import StatusBadge from "../../components/ui/StatusBadge";
import { Checkbox, Select } from "../../components/ui/Input";
import { useUiStore } from "../../lib/store/useUiStore";
import { applyTheme } from "../../lib/store/theme";
import type { Theme } from "../../lib/types.extra";
import {
  DEFAULT_TTS_RATE_LEVEL,
  UI_SCALE_PRESETS,
  isTtsSupported,
  listBrowserVoices,
  previewVoice,
  rateLabelForLevel,
  stopSpeech,
  type SpeechVoiceOption,
  type UiScalePreset,
} from "../../lib/accessibilityTts";

const THEME_OPTIONS: { value: Theme; label: string; desc: string }[] = [
  { value: "system", label: "Ikuti sistem", desc: "Sesuaikan otomatis dengan OS" },
  { value: "light", label: "Terang", desc: "Alabaster cerah kontras tinggi" },
  { value: "dark", label: "Gelap", desc: "Obsidian nyaman di ruang redup" },
];

export default function Settings() {
  const navigate = useNavigate();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const uiScale = useUiStore((s) => s.uiScale);
  const setUiScale = useUiStore((s) => s.setUiScale);
  const ttsHoverEnabled = useUiStore((s) => s.ttsHoverEnabled);
  const ttsVoiceUri = useUiStore((s) => s.ttsVoiceUri);
  const ttsRateLevel = useUiStore((s) => s.ttsRateLevel);
  const setTtsConfig = useUiStore((s) => s.setTtsConfig);
  const addToast = useUiStore((s) => s.addToast);

  const [voices, setVoices] = useState<SpeechVoiceOption[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>(
    ttsHoverEnabled
      ? "Pembacaan otomatis saat hover aktif."
      : "Pembacaan otomatis nonaktif."
  );

  const ttsSupported = isTtsSupported();

  useEffect(() => {
    if (!ttsSupported) return;
    const refresh = () => setVoices(listBrowserVoices());
    refresh();
    window.speechSynthesis.addEventListener?.("voiceschanged", refresh);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", refresh);
    };
  }, [ttsSupported]);

  useEffect(() => {
    setStatusMessage(
      !ttsSupported
        ? "Browser ini tidak mendukung Web Speech API Text-to-Speech."
        : ttsHoverEnabled
          ? "Pembacaan otomatis aktif — arahkan pointer ke tombol, judul, atau sel tabel selama 0,7 detik."
          : "Pembacaan otomatis nonaktif."
    );
  }, [ttsHoverEnabled, ttsSupported]);

  const handleToggleTts = (checked: boolean) => {
    setTtsConfig({ ttsHoverEnabled: checked });
    if (!checked) {
      stopSpeech();
      addToast("Text-to-speech saat hover dimatikan.", "info");
    } else {
      addToast("Text-to-speech saat hover diaktifkan.", "success");
    }
  };

  const handlePreview = () => {
    const ok = previewVoice({ voiceUri: ttsVoiceUri, rateLevel: ttsRateLevel });
    if (!ok) {
      addToast("Suara browser belum siap diputar.", "warning");
    } else {
      setStatusMessage("Memutar contoh suara pembacaan…");
    }
  };

  const handleReset = () => {
    setTtsConfig({
      ttsHoverEnabled: false,
      ttsVoiceUri: "",
      ttsRateLevel: DEFAULT_TTS_RATE_LEVEL,
    });
    setUiScale("auto");
    setTheme("system");
    applyTheme("system");
    stopSpeech();
    addToast("Pengaturan aksesibilitas & tampilan dikembalikan ke default.", "success");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        overline="Preferensi & Aksesibilitas"
        compass="neutral"
        title="Pengaturan"
        lead="Atur cara VELA membacakan teks saat pointer diarahkan ke antarmuka, skala tampilan (70%–150%), dan tema."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/tanya-vela")}
            >
              <Sparkles size={14} strokeWidth={1.7} />
              Studio AI &amp; DKB
            </Button>
            <Button variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw size={14} strokeWidth={1.7} />
              Reset default
            </Button>
          </div>
        }
      />

      {/* Aksesibilitas Text-to-Speech (Paritas app/ui/accessibility.py) */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center bg-empiris-bg border border-empiris-border text-empiris shrink-0"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {ttsHoverEnabled ? (
                <Volume2 size={17} strokeWidth={1.7} />
              ) : (
                <VolumeX size={17} strokeWidth={1.7} />
              )}
            </div>
            <div>
              <h2 className="text-base font-semibold text-fg">
                Aksesibilitas · Text-to-Speech saat Hover
              </h2>
              <p className="text-xs text-muted mt-0.5 leading-relaxed">
                Text-to-speech membacakan label, teks singkat, tombol, dan isi sel
                tabel setelah pointer berhenti sebentar (0,7 detik) di atasnya.
              </p>
            </div>
          </div>
          <StatusBadge
            kind={ttsHoverEnabled ? "good" : "info"}
            label={ttsHoverEnabled ? "On" : "Off"}
          />
        </div>

        <div className="space-y-5">
          <div
            className="p-3.5 bg-subtle/60 border border-line flex items-center justify-between gap-4"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <Checkbox
              id="accessibility-tts-toggle"
              checked={ttsHoverEnabled}
              disabled={!ttsSupported}
              onChange={(e) => handleToggleTts(e.target.checked)}
              label="Bacakan teks saat diarahkan"
            />
            <span className="text-xs font-medium text-muted shrink-0">
              {ttsHoverEnabled ? "Aktif" : "Nonaktif"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
            <div>
              <label
                htmlFor="accessibility-voice-select"
                className="block text-xs font-semibold text-fg mb-1.5"
              >
                Suara pembacaan
              </label>
              <Select
                id="accessibility-voice-select"
                value={ttsVoiceUri}
                disabled={!ttsSupported}
                onChange={(e) => setTtsConfig({ ttsVoiceUri: e.target.value })}
                options={[
                  {
                    value: "",
                    label: "Otomatis (prioritas Bahasa Indonesia jika tersedia)",
                  },
                  ...voices.map((v) => ({ value: v.uri, label: v.label })),
                ]}
              />
              <p className="text-[11.5px] text-muted mt-1">
                Pilihan suara mengikuti paket text-to-speech yang terpasang di
                sistem operasi &amp; browser Anda ({voices.length} suara terdeteksi).
              </p>
            </div>
            <div className="flex items-center gap-2 pb-5">
              <Button
                variant="secondary"
                size="sm"
                disabled={!ttsSupported}
                onClick={handlePreview}
              >
                <Play size={13} strokeWidth={1.8} />
                Dengar contoh
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!ttsSupported}
                onClick={() => {
                  stopSpeech();
                  setStatusMessage("Pembacaan dihentikan.");
                }}
                aria-label="Hentikan pembacaan suara"
              >
                <Square size={13} strokeWidth={1.8} />
                Stop
              </Button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="accessibility-rate-slider"
                className="text-xs font-semibold text-fg"
              >
                Kecepatan membaca
              </label>
              <span className="text-xs font-mono text-fg-2 tabular-nums">
                {rateLabelForLevel(ttsRateLevel)}
              </span>
            </div>
            <input
              id="accessibility-rate-slider"
              type="range"
              min={0}
              max={10}
              step={1}
              value={ttsRateLevel}
              disabled={!ttsSupported}
              onChange={(e) =>
                setTtsConfig({ ttsRateLevel: Number(e.target.value) })
              }
              className="w-full accent-[var(--color-empiris)] cursor-pointer"
              aria-label="Kecepatan membaca"
            />
            <div className="flex justify-between text-[11px] text-muted mt-1">
              <span>Lebih pelan (0)</span>
              <span>Normal (10)</span>
            </div>
          </div>

          <p
            className="text-xs text-fg-2 px-3 py-2 bg-surface border border-line"
            style={{ borderRadius: "var(--radius-xs)" }}
            role="status"
            aria-live="polite"
          >
            Status: {statusMessage}
          </p>
        </div>
      </Card>

      {/* Skala Tampilan UI (Paritas app/ui/scale.py 70%–150%) */}
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div
            className="w-9 h-9 flex items-center justify-center bg-subtle border border-line text-fg shrink-0"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <Sliders size={16} strokeWidth={1.7} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg">
              Skala Tampilan Antarmuka
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Sesuaikan ukuran teks &amp; komponen (70%–150%) agar nyaman dibaca
              pada berbagai ukuran layar monitor maupun proyektor kelas.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {UI_SCALE_PRESETS.map((preset: UiScalePreset) => {
            const active = uiScale === preset;
            return (
              <button
                key={String(preset)}
                type="button"
                onClick={() => {
                  setUiScale(preset);
                  addToast(
                    `Skala tampilan diatur ke ${preset === "auto" ? "Auto (100%)" : `${preset}%`}.`,
                    "info"
                  );
                }}
                className={[
                  "vela-pressable px-3.5 py-2 text-xs font-semibold border cursor-pointer tabular-nums",
                  active
                    ? "bg-empiris-bg text-empiris border-empiris"
                    : "bg-surface text-fg-2 border-line hover:border-fg/30 hover:text-fg",
                ].join(" ")}
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                {preset === "auto" ? "Auto" : `${preset}%`}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Tema Tampilan */}
      <Card>
        <h2 className="text-base font-semibold text-fg mb-1">Tema Warna</h2>
        <p className="text-xs text-muted mb-4">
          Pilih tampilan terang, gelap, atau ikuti preferensi sistem operasi Anda.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.value;
            const Icon =
              opt.value === "light"
                ? Sun
                : opt.value === "dark"
                  ? Moon
                  : Monitor;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setTheme(opt.value);
                  applyTheme(opt.value);
                }}
                className={[
                  "vela-pressable text-left p-3.5 border cursor-pointer",
                  active
                    ? "bg-empiris-bg/70 border-empiris text-fg"
                    : "bg-surface border-line text-fg-2 hover:border-fg/30",
                ].join(" ")}
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex items-center gap-2 font-semibold text-xs text-fg">
                  <Icon size={14} strokeWidth={1.7} />
                  {opt.label}
                </div>
                <p className="text-[11.5px] text-muted mt-1">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
