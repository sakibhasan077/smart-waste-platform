import Image from "next/image";
import { getAdminCategories } from "@/lib/services/category-service";
import { CategoryCreateDialog } from "./category-create-dialog";
import { CategoryDeleteDialog } from "./category-delete-dialog";
import { CategoryEditDialog } from "./category-edit-dialog";

const priceFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default async function CategoryPage() {
  const categories = await getAdminCategories();

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
            Catalog management
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Waste categories
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Browse category details, current pricing, and availability.
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{categories.length}</span>
            {categories.length === 1 ? "category" : "categories"}
          </p>
          <CategoryCreateDialog />
        </div>
      </header>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
        <div className="flex flex-col gap-1 border-b border-border/70 px-5 py-4 sm:px-6">
          <h2 className="font-heading text-base font-semibold text-foreground">
            All categories
          </h2>
          <p className="text-sm text-muted-foreground">
            Inactive categories are not shown to customers creating new requests.
          </p>
        </div>

        {categories.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"
            >
              <span className="text-xl font-semibold">0</span>
            </span>
            <h3 className="mt-4 font-heading text-base font-semibold text-foreground">
              No categories yet
            </h3>
            <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
              Categories will appear here after they have been added to the catalog.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <caption className="sr-only">
                Waste categories with image, description, price per kilogram, and status
              </caption>
              <thead className="bg-muted/40">
                <tr className="border-b border-border/70">
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:px-6"
                  >
                    Category
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Description
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Price per kg
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:px-6"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {categories.map((category) => (
                  <tr
                    key={category._id}
                    className="align-middle transition-colors hover:bg-muted/25"
                  >
                    <td className="px-5 py-4 sm:px-6">
                      <div className="flex min-w-48 items-center gap-3">
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                          <Image
                            src={category.image}
                            alt=""
                            fill
                            sizes="48px"
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                        <span className="font-semibold text-foreground">
                          {category.name}
                        </span>
                      </div>
                    </td>
                    <td className="max-w-md px-5 py-4 text-sm leading-6 text-muted-foreground">
                      {category.description}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-foreground tabular-nums">
                      {priceFormatter.format(category.pricePerKg)}
                      <span className="ml-1 text-muted-foreground">/ kg</span>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          category.isActive
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-1.5 rounded-full ${
                            category.isActive ? "bg-primary" : "bg-muted-foreground/60"
                          }`}
                        />
                        {category.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right sm:px-6">
                      <div className="flex items-center justify-end gap-2">
                        <CategoryEditDialog category={category} />
                        {category.isActive ? (
                          <CategoryDeleteDialog category={category} />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
