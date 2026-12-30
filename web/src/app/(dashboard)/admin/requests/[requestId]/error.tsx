"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function CollectionRequestDetailsError({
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
        Collection request could not be loaded
      </h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        The collection request details are temporarily unavailable. Check your
        connection and try again.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Button type="button" onClick={retry}>
          Try again
        </Button>
        <Link
          href="/admin/requests"
          className={buttonVariants({ variant: "outline" })}
        >
          Back to Collection Requests
        </Link>
      </div>
    </section>
  );
}
