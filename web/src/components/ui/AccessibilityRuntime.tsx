import { useEffect, useRef } from "react";
import { useUiStore } from "../../lib/store/useUiStore";
import {
  HOVER_SPEECH_DELAY_MS,
  applyUiScale,
  extractReadableText,
  findReadableElement,
  isTtsSupported,
  speakText,
  stopSpeech,
} from "../../lib/accessibilityTts";

/**
 * Runtime global untuk fitur Aksesibilitas Hover TTS (delay 700ms) & Skala UI (70%–150%).
 * Terpasang di AppShell sehingga aktif konsisten di seluruh halaman VELA Web.
 */
export default function AccessibilityRuntime() {
  const ttsHoverEnabled = useUiStore((s) => s.ttsHoverEnabled);
  const ttsVoiceUri = useUiStore((s) => s.ttsVoiceUri);
  const ttsRateLevel = useUiStore((s) => s.ttsRateLevel);
  const uiScale = useUiStore((s) => s.uiScale);

  const timerRef = useRef<number | null>(null);
  const lastSpokenRef = useRef<{ el: HTMLElement | null; text: string }>({
    el: null,
    text: "",
  });

  // Terapkan preset Skala UI (70%–150% atau Auto)
  useEffect(() => {
    applyUiScale(uiScale);
  }, [uiScale]);

  // Pasang event listener Hover & Focus TTS saat aktif
  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    if (!ttsHoverEnabled || !isTtsSupported()) {
      clearTimer();
      stopSpeech();
      lastSpokenRef.current = { el: null, text: "" };
      return;
    }

    const scheduleForElement = (target: EventTarget | null) => {
      const el = findReadableElement(target);
      if (!el) return;
      const text = extractReadableText(el);
      if (!text) return;
      if (
        lastSpokenRef.current.el === el &&
        lastSpokenRef.current.text === text
      ) {
        return;
      }
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        lastSpokenRef.current = { el, text };
        speakText(text, { voiceUri: ttsVoiceUri, rateLevel: ttsRateLevel });
      }, HOVER_SPEECH_DELAY_MS);
    };

    const handlePointerOver = (e: PointerEvent) => {
      scheduleForElement(e.target);
    };

    const handleFocusIn = (e: FocusEvent) => {
      scheduleForElement(e.target);
    };

    const handlePointerOut = (e: PointerEvent) => {
      const leaving = findReadableElement(e.target);
      const entering = findReadableElement(e.relatedTarget);
      if (leaving && leaving !== entering) {
        clearTimer();
        if (lastSpokenRef.current.el === leaving) {
          lastSpokenRef.current = { el: null, text: "" };
        }
      }
    };

    document.addEventListener("pointerover", handlePointerOver, true);
    document.addEventListener("pointerout", handlePointerOut, true);
    document.addEventListener("focusin", handleFocusIn, true);

    return () => {
      clearTimer();
      stopSpeech();
      document.removeEventListener("pointerover", handlePointerOver, true);
      document.removeEventListener("pointerout", handlePointerOut, true);
      document.removeEventListener("focusin", handleFocusIn, true);
    };
  }, [ttsHoverEnabled, ttsVoiceUri, ttsRateLevel]);

  return null;
}
