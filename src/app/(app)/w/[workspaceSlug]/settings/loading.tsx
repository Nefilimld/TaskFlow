import { Skeleton } from "@/components/ui/skeletons";

export default function SettingsLoading() {
  return (
    <>
      <div className="h-12 border-b border-[var(--color-border)] bg-[var(--color-header)]" />
      <div className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-80" />
          </div>
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>

        <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-6">
          <Skeleton className="h-5 w-44" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>

        <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-6">
          <Skeleton className="h-5 w-40" />
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4].map((tag) => (
              <Skeleton key={tag} className="h-8 w-24 rounded-full" />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
