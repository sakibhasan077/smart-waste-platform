export default function OperatorDetailsLoading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading operator details"
      className="space-y-6"
    >
      <div className="h-5 w-36 animate-pulse rounded bg-muted" />

      <div className="flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="size-14 shrink-0 animate-pulse rounded-2xl bg-muted" />
          <div>
            <div className="h-3 w-32 animate-pulse rounded bg-muted" />
            <div className="mt-3 h-8 w-48 animate-pulse rounded bg-muted" />
            <div className="mt-3 h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
          </div>
        </div>
        <div className="h-10 w-36 animate-pulse rounded-lg bg-muted" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="h-5 w-36 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="grid gap-px bg-border/70 sm:grid-cols-2">
          {[0, 1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className={`bg-card px-5 py-4 sm:px-6 ${item === 0 ? "sm:col-span-2" : ""}`}
            >
              <div className="h-3 w-24 animate-pulse rounded bg-muted" />
              <div className="mt-3 h-4 w-44 max-w-full animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>

      <p role="status" className="sr-only">
        Loading operator details
      </p>
    </section>
  );
}
