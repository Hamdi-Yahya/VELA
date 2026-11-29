/** Klien HTTP dasar — semua request API lewat sini */

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

/** Pesan error HTTP ramah awam sesuai design.md §7.4 */
export const HTTP_MESSAGES: Record<number, string> = {
  400: "Permintaan tidak valid. Periksa format file atau masukan yang dikirim.",
  401: "Sesi habis, silakan muat ulang halaman.",
  403: "Akses ditolak.",
  404: "Layanan atau data tidak ditemukan.",
  413: "File terlalu besar. Batasnya 10 MB. Coba simpan sebagian baris saja, lalu unggah lagi.",
  422: "Data yang dikirim tidak sesuai format yang diharapkan.",
  429: "Terlalu banyak permintaan dalam 1 menit. Tunggu sebentar, lalu coba lagi.",
  500: "Server mengalami kesalahan saat memproses data. Coba lagi sebentar.",
  502: "Server belum merespons. Coba lagi beberapa detik lagi.",
  503: "Layanan sedang tidak tersedia sementara. Coba lagi sebentar.",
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

export function extractErrorMessage(
  status: number,
  rawBody: string,
  contentType = ""
): string {
  let detail: string | undefined;
  if (rawBody && (contentType.includes("application/json") || rawBody.trim().startsWith("{"))) {
    try {
      const parsed = JSON.parse(rawBody) as { detail?: unknown };
      if (typeof parsed?.detail === "string" && parsed.detail.trim()) {
        detail = parsed.detail.trim();
      }
    } catch {
      // Abaikan jika body bukan JSON valid
    }
  }
  const fallback = HTTP_MESSAGES[status] ?? `Kesalahan server (${status}).`;
  if (!detail) return fallback;
  if (status === 413 && !detail.includes("simpan sebagian")) {
    return `${detail} Coba simpan sebagian baris saja, lalu unggah lagi.`;
  }
  return detail;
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
      const ct = res.headers.get("content-type") ?? "";
      let bodyText = "";
      try {
        bodyText = await res.text();
      } catch {
        // Abaikan jika gagal membaca body error
      }
      const retryRaw = res.headers.get("Retry-After");
      const retryAfter = retryRaw ? Number.parseInt(retryRaw, 10) : undefined;
      const msg = extractErrorMessage(res.status, bodyText, ct);
      throw new ApiError(
        res.status,
        msg,
        Number.isFinite(retryAfter) ? retryAfter : undefined
      );
    }

    const ct = res.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) return res.json() as Promise<T>;
    return res.text() as unknown as Promise<T>;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof ApiError) throw err;
    if ((err as Error).name === "AbortError")
      throw new ApiError(0, "Permintaan melebihi batas waktu. Coba lagi dengan file lebih kecil atau tunggu sebentar.");
    throw new ApiError(0, "Tidak dapat terhubung ke server backend. Pastikan server API aktif.");
  }
}

export function checkHealth(): Promise<{ status: string }> {
  return apiFetch<{ status: string }>("/api/health", undefined, 5_000);
}
