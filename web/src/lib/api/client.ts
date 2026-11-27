/** Klien HTTP dasar — semua request API lewat sini */

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

/** Pesan error HTTP dalam Bahasa Indonesia yang mudah dipahami */
const HTTP_MESSAGES: Record<number, string> = {
  400: "Permintaan tidak valid. Periksa masukan yang dikirim.",
  401: "Sesi habis, silakan muat ulang halaman.",
  403: "Akses ditolak.",
  404: "Layanan atau data tidak ditemukan.",
  413: "File terlalu besar. Batasnya 10 MB untuk CSV (20 MB untuk Vision).",
  422: "Data yang dikirim tidak sesuai format.",
  429: "Terlalu banyak permintaan dalam 1 menit. Tunggu sebentar, lalu coba lagi.",
  500: "Server mengalami kesalahan. Coba lagi nanti.",
  502: "Server tidak merespons.",
  503: "Layanan sedang tidak tersedia.",
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Fetch ke endpoint API dengan timeout yang dapat dikonfigurasi */
export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 60_000
): Promise<T> {
  const url = `${BASE}${path}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    clearTimeout(timer);

    if (!res.ok) {
      let detail: string | undefined;
      try {
        const ct = res.headers.get("content-type") ?? "";
        if (ct.includes("application/json")) {
          const body = (await res.json()) as { detail?: string };
          if (typeof body?.detail === "string" && body.detail.trim()) {
            detail = body.detail.trim();
          }
        }
      } catch {
        // Abaikan jika body error bukan JSON
      }
      const retryRaw = res.headers.get("Retry-After");
      const retryAfter = retryRaw ? Number.parseInt(retryRaw, 10) : undefined;
      const msg =
        detail ??
        HTTP_MESSAGES[res.status] ??
        `Kesalahan server (${res.status}).`;
      throw new ApiError(res.status, msg, Number.isFinite(retryAfter) ? retryAfter : undefined);
    }

    const ct = res.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) return res.json() as Promise<T>;
    return res.text() as unknown as Promise<T>;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof ApiError) throw err;
    if ((err as Error).name === "AbortError")
      throw new ApiError(0, "Permintaan melebihi batas waktu.");
    throw new ApiError(0, "Tidak dapat terhubung ke server backend.");
  }
}

export function checkHealth(): Promise<{ status: string }> {
  return apiFetch<{ status: string }>("/api/health", undefined, 5_000);
}
