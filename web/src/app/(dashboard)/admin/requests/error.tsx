"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CollectionRequestsPageError({
  retry,
}: {
  retry: () => void;
}) {
  return (
    <section
      role="alert"
      className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-destructive/20 bg-card px-6 py-12 text-center"
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertCircle aria-hidden="true" className="size-5" />
      </span>
      <h1 className="mt-4 font-heading text-lg font-semibold text-foreground">
        Collection requests could not be loaded
      </h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        The collection request directory is temporarily unavailable. Check your
        connection and try again.
      </p>
      <Button type="button" onClick={retry} className="mt-5">
        Try again
      </Button>
    </section>
  );
}
