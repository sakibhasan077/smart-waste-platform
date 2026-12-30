export default function RequestPickupLoading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading pickup request form"
      className="mx-auto max-w-5xl space-y-6"
    >
      <div className="border-b border-border/70 pb-6">
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-9 w-64 max-w-full animate-pulse rounded bg-muted" />
        <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-14 animate-pulse rounded-xl border border-border bg-card"
          />
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="space-y-5 p-5 sm:p-6 lg:p-8">
          <div className="h-6 w-56 animate-pulse rounded bg-muted" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-2xl border border-border bg-muted/40"
              />
            ))}
          </div>
        </div>
        <div className="h-20 animate-pulse border-t border-border/70 bg-muted/20" />
      </div>
      <p role="status" className="sr-only">
        Loading pickup request form
      </p>
    </section>
  );
}
