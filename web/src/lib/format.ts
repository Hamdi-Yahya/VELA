const integer = new Intl.NumberFormat("id-ID");
const oneDecimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const twoDecimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const threeDecimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 });

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

export function formatInt(value: number | null | undefined): string {
  const num = toFiniteNumber(value);
  if (num === null) return "—";
  return integer.format(Math.round(num));
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  const num = toFiniteNumber(value);
  if (num === null) return "—";
  if (digits <= 1) return oneDecimal.format(num);
  if (digits === 2) return twoDecimal.format(num);
  return threeDecimal.format(num);
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  const num = toFiniteNumber(value);
  if (num === null) return "—";
  return `${formatNumber(num, digits)}%`;
}

export function formatBytes(value: number | null | undefined): string {
  const num = toFiniteNumber(value);
  if (num === null || num <= 0) return "0 B";
  if (num < 1024) return `${Math.round(num)} B`;
  if (num < 1024 * 1024) return `${oneDecimal.format(num / 1024)} KB`;
  return `${oneDecimal.format(num / (1024 * 1024))} MB`;
}

export function fileExtension(filename: string): string {
  const clean = (filename || "").split(/[\\/]/).pop() ?? filename;
  const dot = clean.lastIndexOf(".");
  return dot > 0 ? clean.slice(dot + 1).toUpperCase().slice(0, 4) : "DATA";
}

export function shortName(name: string, limit = 16): string {
  const text = String(name ?? "");
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}
