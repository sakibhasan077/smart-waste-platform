export default function CategoryPageLoading() {
  return (
    <section aria-busy="true" aria-label="Loading waste categories" className="space-y-6">
      <div className="border-b border-border/70 pb-6">
        <div className="h-3 w-36 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-8 w-60 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="h-5 w-36 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-4 w-64 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="space-y-4 p-5 sm:px-6">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-4 border-b border-border/50 pb-4">
              <div className="size-12 animate-pulse rounded-xl bg-muted" />
              <div className="h-4 w-40 animate-pulse rounded bg-muted" />
              <div className="ml-auto h-4 w-24 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
      <p role="status" className="sr-only">
        Loading categories
      </p>
    </section>
  );
}
