import Button from "./Button";
import Card from "./Card";
import ProgressBar from "./ProgressBar";
import { cancelJob } from "../../lib/api/jobs";
import type { JobStatusResponse } from "../../lib/types.extra";

interface JobProgressProps {
  job: JobStatusResponse<unknown> | undefined;
  jobId: string;
  onCancelled?: () => void;
}

/** Tampilan progres job latar belakang dengan fase, bar, dan tombol batalkan */
export default function JobProgress({ job, jobId, onCancelled }: JobProgressProps) {
  const done = job?.progress?.done ?? 0;
  const total = job?.progress?.total || 100;
  const pct = total > 0 ? (done / total) * 100 : 0;

  const handleCancel = async () => {
    try {
      await cancelJob(jobId);
    } catch {
      // Abaikan jika job sudah selesai
    }
    onCancelled?.();
  };

  return (
    <Card padding="md" aria-live="polite">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-muted font-medium">
              Proses Berjalan
            </p>
            <p className="text-sm font-medium text-fg truncate">
              {job?.phase || "Menghubungi server…"}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleCancel}>
            Batalkan
          </Button>
        </div>

        <ProgressBar
          value={pct}
          label={job?.progress?.message || "Memproses data…"}
          showPercent
        />
      </div>
    </Card>
  );
}

