import type { QualityItem } from "../lib/types";

/** Susun kalimat ringkasan kondisi dataset dalam bahasa sehari-hari */
export function summarizeQuality(quality: QualityItem[]): {
  headline: string;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
} {
  const criticalCount = quality.filter((q) => q.severity === "critical").length;
  const warningCount = quality.filter((q) => q.severity === "warning").length;
  const infoCount = quality.filter((q) => q.severity === "info").length;

  if (criticalCount === 0 && warningCount === 0) {
    return {
      headline: "Data kamu terlihat bersih dan siap dianalisis lebih lanjut.",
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
      warningCount > 0 ? ` dan ${warningCount} peringatan` : ""
    } pada dataset ini.`,
    criticalCount,
    warningCount,
    infoCount,
  };
}

/** Ubah skor 0–100 menjadi frasa keyakinan yang mudah dipahami */
export function confidenceLabel(score?: number | null): string {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return "Perlu tinjauan";
  }
  const normalized = score <= 1 ? score * 100 : score;
  if (normalized >= 80) return `Sangat yakin (${Math.round(normalized)}/100)`;
  if (normalized >= 60) return `Cukup yakin (${Math.round(normalized)}/100)`;
  return `Keyakinan awal (${Math.round(normalized)}/100)`;
}

