import type { QualityItem } from "./types";

/** Susun kalimat ringkasan kondisi dataset dalam bahasa sehari-hari (design.md §7.3 & §8.1) */
export function summarizeQuality(quality?: QualityItem[] | null): {
  headline: string;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
} {
  const list = Array.isArray(quality) ? quality : [];
  const criticalCount = list.filter((q) => q?.severity === "critical").length;
  const warningCount = list.filter((q) => q?.severity === "warning").length;
  const infoCount = list.filter((q) => q?.severity === "info").length;

  if (criticalCount === 0 && warningCount === 0) {
    return {
      headline: "Data kamu bersih dan siap dianalisis lebih lanjut.",
      criticalCount,
      warningCount,
      infoCount,
    };
  }
  if (criticalCount === 0) {
    return {
      headline: `Data kamu cukup baik. Ada ${warningCount} hal yang sebaiknya dicek sebelum pemodelan.`,
      criticalCount,
      warningCount,
      infoCount,
    };
  }
  return {
    headline: `Perlu perhatian: ditemukan ${criticalCount} masalah kritis${
      warningCount > 0 ? ` dan ${warningCount} hal yang sebaiknya dicek` : ""
    } pada dataset ini.`,
    criticalCount,
    warningCount,
    infoCount,
  };
}

/** Ubah skor 0–100 menjadi frasa keyakinan ramah awam (design.md §7.4 & §8.5) */
export function confidenceLabel(score?: number | null): string {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return "Perlu tinjauan";
  }
  const normalized = score <= 1 ? score * 100 : score;
  const rounded = Math.round(Math.min(100, Math.max(0, normalized)));
  if (rounded >= 80) return `Sangat cocok (${rounded}/100)`;
  if (rounded >= 60) return `Cukup cocok (${rounded}/100)`;
  return `Kurang yakin (${rounded}/100)`;
}
