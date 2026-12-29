import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ClipboardPlus, Recycle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getPublicCategories } from "@/lib/services/category-service";
import { CategoryDetailsDialog } from "./category-details-dialog";

export const metadata: Metadata = {
  title: "Waste Categories | EcoCycle",
  description:
    "Browse the waste categories EcoCycle accepts and view current pricing per kilogram.",
};

const priceFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default async function WasteCategoriesPage() {
  const categories = await getPublicCategories();

  return (
    <div className="page-container py-10 sm:py-14">
      <header className="flex flex-col gap-6 border-b border-border/70 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
            What we accept
          </p>
          <h1 className="type-page-heading mt-3 font-heading font-bold tracking-tight text-foreground">
            Waste Categories
          </h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            Explore the waste categories we collect, review what belongs in each
            category, and check current pricing per kilogram.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <Link
            href="/login"
            className={buttonVariants({
              className: "h-11 gap-2 rounded-xl px-5 text-sm font-semibold",
            })}
          >
            <ClipboardPlus aria-hidden="true" />
            Request Pickup
          </Link>
          <p className="text-xs text-muted-foreground">
            Sign in to request a pickup.
          </p>
        </div>
      </header>

      <section aria-labelledby="category-list-heading" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="category-list-heading"
            className="type-section-heading font-heading font-bold text-foreground"
          >
            Available categories
          </h2>
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">
              {categories.length}
            </span>
            {categories.length === 1 ? "category" : "categories"}
          </p>
        </div>

        {categories.length === 0 ? (
          <div className="mt-6 flex min-h-64 flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm shadow-foreground/5">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"
            >
              <Recycle className="size-5" />
            </span>
            <h3 className="mt-4 font-heading text-lg font-semibold text-foreground">
              No categories available
            </h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Active waste categories will appear here once they are added to the
              catalog. Please check back soon.
            </p>
          </div>
        ) : (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <li key={category._id}>
                <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
                  <div className="relative aspect-16/10 w-full overflow-hidden border-b border-border/70 bg-muted">
                    <Image
                      src={category.image}
                      alt=""
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex flex-1 flex-col gap-4 p-5">
                    <div>
                      <h3 className="type-card-heading font-heading font-bold text-foreground">
                        {category.name}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">
                        {category.description}
                      </p>
                    </div>

                    <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-border/70 pt-4">
                      <div>
                        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          Price per kg
                        </p>
                        <p className="mt-1 font-heading text-xl font-bold text-primary tabular-nums">
                          {priceFormatter.format(category.pricePerKg)}
                          <span className="ml-1 text-sm font-medium text-muted-foreground">
                            / kg
                          </span>
                        </p>
                      </div>
                      <CategoryDetailsDialog category={category} />
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
