export default function ServiceAreasPageLoading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading collection areas"
      className="space-y-6"
    >
      <div className="flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="h-3 w-36 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-8 w-56 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="h-9 w-36 animate-pulse rounded-full bg-muted" />
          <div className="h-10 w-28 animate-pulse rounded-lg bg-muted" />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="h-5 w-40 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="flex-1">
              <div className="h-3 w-16 animate-pulse rounded bg-muted" />
              <div className="mt-2 h-11 w-full animate-pulse rounded-xl bg-muted" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:flex">
              <div>
                <div className="h-3 w-14 animate-pulse rounded bg-muted" />
                <div className="mt-2 h-11 w-36 animate-pulse rounded-xl bg-muted" />
              </div>
              <div>
                <div className="h-3 w-24 animate-pulse rounded bg-muted" />
                <div className="mt-2 h-11 w-24 animate-pulse rounded-xl bg-muted" />
              </div>
              <div className="col-span-2 sm:col-span-1 sm:self-end">
                <div className="h-11 w-24 animate-pulse rounded-lg bg-muted" />
              </div>
            </div>
          </div>
        </div>

        <div className="divide-y divide-border/70">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="flex items-center gap-4 px-5 py-4 sm:px-6"
            >
              <div className="size-9 shrink-0 animate-pulse rounded-full bg-muted" />
              <div className="h-4 w-36 animate-pulse rounded bg-muted" />
              <div className="hidden h-4 w-28 animate-pulse rounded bg-muted sm:block" />
              <div className="hidden h-4 w-48 animate-pulse rounded bg-muted lg:block" />
              <div className="ml-auto h-6 w-20 animate-pulse rounded-full bg-muted" />
              <div className="hidden h-4 w-24 animate-pulse rounded bg-muted lg:block" />
              <div className="hidden h-7 w-20 animate-pulse rounded-lg bg-muted sm:block" />
            </div>
          ))}
        </div>
      </div>

      <p role="status" className="sr-only">
        Loading collection areas
      </p>
    </section>
  );
}
