
interface MetricProps {
  value: string | number;
  label: string;
  sub?: string;
}

/** Tampilan metrik besar — angka + label + catatan opsional */
export default function Metric({ value, label, sub }: MetricProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-2xl font-semibold text-fg tabular-nums">{value}</p>
      <p className="text-xs font-medium text-muted uppercase tracking-wide">{label}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}
