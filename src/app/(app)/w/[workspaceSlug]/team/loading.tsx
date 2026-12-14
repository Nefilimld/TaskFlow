import { Skeleton } from "@/components/ui/skeletons";

export default function TeamLoading() {
  return (
    <>
      <div className="h-12 border-b border-[var(--color-border)] bg-[var(--color-header)]" />
      <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-4 w-80" />
          </div>
          <Skeleton className="h-9 w-44 rounded-xl" />
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)]">
          <div className="divide-y divide-[var(--color-border)]">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-52" />
                  </div>
                </div>
                <Skeleton className="h-8 w-36 rounded-xl" />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="mt-4 h-48 w-full rounded-xl" />
        </div>
      </div>
    </>
  );
}
