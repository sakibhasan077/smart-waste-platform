export default function WasteCategoriesLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading waste categories"
      className="page-container py-10 sm:py-14"
    >
      <div className="flex flex-col gap-6 border-b border-border/70 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <div className="h-3 w-32 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-10 w-72 max-w-full animate-pulse rounded bg-muted" />
          <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="h-11 w-40 animate-pulse rounded-xl bg-muted" />
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <div className="h-7 w-52 animate-pulse rounded bg-muted" />
        <div className="h-9 w-28 animate-pulse rounded-full bg-muted" />
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5"
          >
            <div className="aspect-[16/10] w-full animate-pulse bg-muted" />
            <div className="space-y-3 p-5">
              <div className="h-5 w-36 animate-pulse rounded bg-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
              <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
              <div className="mt-5 flex items-end justify-between gap-4 border-t border-border/70 pt-4">
                <div>
                  <div className="h-3 w-20 animate-pulse rounded bg-muted" />
                  <div className="mt-2 h-6 w-24 animate-pulse rounded bg-muted" />
                </div>
                <div className="h-7 w-28 animate-pulse rounded-lg bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <p role="status" className="sr-only">
        Loading waste categories
      </p>
    </div>
  );
}
