import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-shimmer rounded-lg bg-[var(--color-surface-2)]",
        className
      )}
    />
  );
}

export function KanbanBoardSkeleton() {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {[0, 1, 2, 3].map((col) => (
        <div
          key={col}
          className="w-[312px] shrink-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-3"
        >
          <div className="mb-3 flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Skeleton className="h-2.5 w-2.5 rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-5 w-7 rounded-full" />
          </div>

          <div className="space-y-3">
            {[0, 1, 2].map((card) => (
              <div
                key={card}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3.5"
              >
                {card === 0 && <Skeleton className="mb-3 aspect-[16/9] w-full rounded-lg" />}
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="mt-3 h-4 w-11/12" />
                <Skeleton className="mt-1.5 h-4 w-2/3" />
                <Skeleton className="mt-3 h-1.5 w-full rounded-full" />
                <div className="mt-3.5 flex items-center justify-between pt-2">
                  <div className="flex -space-x-2">
                    <Skeleton className="h-6 w-6 rounded-full" />
                    <Skeleton className="h-6 w-6 rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListViewSkeleton() {
  return (
    <div className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)]">
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <div
          key={row}
          className="flex items-center justify-between gap-4 px-5 py-3.5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-2/5" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-7 w-7 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-4">
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-6 w-40" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 28 }).map((_, index) => (
          <div
            key={index}
            className="h-24 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)]/50 p-2"
          >
            <Skeleton className="h-3.5 w-6" />
            {index % 3 === 0 && <Skeleton className="mt-2 h-5 w-full rounded-md" />}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-44 rounded-xl" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-8 w-8 rounded-xl" />
            </div>
            <Skeleton className="mt-3 h-8 w-24" />
            <Skeleton className="mt-2 h-3 w-36" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 lg:col-span-8">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="mt-1.5 h-3.5 w-64" />
          <Skeleton className="mt-5 h-72 w-full rounded-xl" />
        </div>
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 lg:col-span-4">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="mt-1.5 h-3.5 w-52" />
          <Skeleton className="mt-5 h-72 w-full rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 lg:col-span-5">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="mt-1.5 h-3.5 w-56" />
          <Skeleton className="mt-5 h-64 w-full rounded-xl" />
        </div>
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 lg:col-span-7">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="mt-1.5 h-3.5 w-60" />
          <Skeleton className="mt-5 h-64 w-full rounded-xl" />
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="mt-1.5 h-3.5 w-64" />
        <Skeleton className="mt-5 h-56 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function TeamTableSkeleton() {
  return (
    <div className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)]">
      {[0, 1, 2, 3, 4].map((row) => (
        <div
          key={row}
          className="flex items-center justify-between gap-4 px-5 py-4"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
      ))}
    </div>
  );
}
