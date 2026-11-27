
/** Blok skeleton loading — abu-abu polos, tanpa shimmer */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={["bg-subtle animate-pulse", className].join(" ")}
      style={{ borderRadius: "var(--radius-sm)" }}
      aria-hidden
    />
  );
}

/** Baris skeleton teks */
export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={`h-4 ${i === lines - 1 ? "w-2/3" : "w-full"}`}
        />
      ))}
    </div>
  );
}

/** Card skeleton */
export function SkeletonCard() {
  return (
    <div
      className="bg-surface border border-line p-4 flex flex-col gap-3"
      style={{ borderRadius: "var(--radius-md)" }}
    >
      <Skeleton className="h-4 w-1/3" />
      <SkeletonText lines={2} />
    </div>
  );
}
