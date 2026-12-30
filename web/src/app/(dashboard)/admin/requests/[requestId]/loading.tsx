export default function CollectionRequestDetailsLoading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading collection request details"
      className="space-y-6"
    >
      <div className="h-5 w-48 animate-pulse rounded bg-muted" />

      <div className="border-b border-border/70 pb-6">
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="h-9 w-40 animate-pulse rounded bg-muted" />
          <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
          <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="mt-3 h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((section) => (
          <div
            key={section}
            className="overflow-hidden rounded-2xl border border-border bg-card"
          >
            <div className="border-b border-border/70 px-5 py-4 sm:px-6">
              <div className="h-5 w-40 animate-pulse rounded bg-muted" />
              <div className="mt-2 h-4 w-64 max-w-full animate-pulse rounded bg-muted" />
            </div>
            <div className="divide-y divide-border/70">
              {[0, 1, 2].map((row) => (
                <div key={row} className="px-5 py-4 sm:px-6">
                  <div className="h-3 w-28 animate-pulse rounded bg-muted" />
                  <div className="mt-3 h-4 w-44 max-w-full animate-pulse rounded bg-muted" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="h-5 w-36 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="divide-y divide-border/70">
          {[0, 1].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
            >
              <div className="flex items-center gap-3">
                <div className="size-14 shrink-0 animate-pulse rounded-lg bg-muted" />
                <div>
                  <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                  <div className="mt-2 h-4 w-44 max-w-full animate-pulse rounded bg-muted" />
                </div>
              </div>
              <div className="h-4 w-24 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>

      <p role="status" className="sr-only">
        Loading collection request details
      </p>
    </section>
  );
}
