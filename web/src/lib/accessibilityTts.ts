/**
 * Pengendali Aksesibilitas Text-to-Speech (Hover TTS) & Skala UI VELA Web.
 * Paritas fitur Desktop `app/ui/accessibility.py` (commit 942ea67 & df6ca88)
 * dan `app/ui/scale.py` (preset skala 70%–150%).
 */

export type UiScalePreset = "auto" | 70 | 80 | 90 | 100 | 110 | 125 | 150;

export const UI_SCALE_PRESETS: readonly UiScalePreset[] = [
  "auto",
  70,
  80,
  90,
  100,
  110,
  125,
  150,
];

export const DEFAULT_TTS_RATE_LEVEL = 7;
export const HOVER_SPEECH_DELAY_MS = 700;
const MAX_SPEECH_LENGTH = 240;

export interface SpeechVoiceOption {
  uri: string;
  label: string;
  lang: string;
}

export function isTtsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

/** Konversi level slider 0..10 (Lebih pelan → Normal) ke kecepatan Web Speech (0.65..1.05). */
export function rateForLevel(level: number): number {
  const clamped = Math.max(0, Math.min(10, Math.round(level)));
  return Number((0.65 + (clamped / 10) * 0.4).toFixed(2));
}

export function rateLabelForLevel(level: number): string {
  const clamped = Math.max(0, Math.min(10, Math.round(level)));
  if (clamped <= 2) return `Sangat pelan (${clamped}/10)`;
  if (clamped <= 5) return `Pelan (${clamped}/10)`;
  if (clamped <= 8) return `Sedang (${clamped}/10)`;
  return `Normal (${clamped}/10)`;
}

export function listBrowserVoices(): SpeechVoiceOption[] {
  if (!isTtsSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  return voices
    .map((v) => ({
      uri: v.voiceURI,
      label: `${v.name} (${v.lang})`,
      lang: v.lang,
    }))
    .sort((a, b) => {
      const aId = a.lang.toLowerCase().startsWith("id") ? 0 : 1;
      const bId = b.lang.toLowerCase().startsWith("id") ? 0 : 1;
      if (aId !== bId) return aId - bId;
      return a.label.localeCompare(b.label);
    });
}

export function stopSpeech(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Abaikan error browser tertentu saat cancel
  }
}

export function speakText(
  text: string,
  options: { voiceUri?: string; rateLevel?: number } = {}
): boolean {
  if (!isTtsSupported()) return false;
  const cleaned = text.replace(/\s+/g, " ").trim().slice(0, MAX_SPEECH_LENGTH);
  if (!cleaned) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.rate = rateForLevel(options.rateLevel ?? DEFAULT_TTS_RATE_LEVEL);
    utterance.lang = "id-ID";

    const voices = window.speechSynthesis.getVoices();
    if (options.voiceUri) {
      const matched = voices.find((v) => v.voiceURI === options.voiceUri);
      if (matched) {
        utterance.voice = matched;
        utterance.lang = matched.lang;
      }
    } else {
      const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith("id"));
      if (idVoice) {
        utterance.voice = idVoice;
        utterance.lang = idVoice.lang;
      }
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function previewVoice(options: {
  voiceUri?: string;
  rateLevel?: number;
}): boolean {
  return speakText(
    "Ini contoh suara pembacaan aksesibilitas VELA. Teks pada tombol, label, dan sel tabel akan dibacakan saat pointer berhenti di atasnya.",
    options
  );
}

const READABLE_SELECTOR =
  'button, a, label, th, td, h1, h2, h3, h4, [role="tab"], [role="button"], [data-tts]';

export function findReadableElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null;
  if (target.closest("[data-tts-ignore]")) return null;
  return target.closest<HTMLElement>(READABLE_SELECTOR);
}

export function extractReadableText(el: HTMLElement | null): string {
  if (!el) return "";
  const explicit =
    el.getAttribute("data-tts") ||
    el.getAttribute("aria-label") ||
    el.getAttribute("title");
  if (explicit && explicit.trim()) {
    return explicit.replace(/\s+/g, " ").trim().slice(0, MAX_SPEECH_LENGTH);
  }
  const raw = el.innerText || el.textContent || "";
  return raw.replace(/\s+/g, " ").trim().slice(0, MAX_SPEECH_LENGTH);
}

export function applyUiScale(scale: UiScalePreset): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (scale === "auto" || scale === 100) {
    root.style.fontSize = "";
    root.removeAttribute("data-ui-scale");
    return;
  }
  const px = Number(((16 * scale) / 100).toFixed(2));
  root.style.fontSize = `${px}px`;
  root.setAttribute("data-ui-scale", String(scale));
}
