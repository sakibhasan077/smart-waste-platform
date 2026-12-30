import { MapPin, Recycle } from "lucide-react";
import { connection } from "next/server";
import { getPublicCategories } from "@/lib/services/category-service";
import { getPublicServiceAreas } from "@/lib/services/service-area-service";
import { RequestPickupForm } from "./request-pickup-form";
import { getPickupDateWindow } from "./request-pickup-format";

export default async function RequestPickupPage() {
  await connection();

  const [categories, serviceAreas] = await Promise.all([
    getPublicCategories(),
    getPublicServiceAreas(),
  ]);
  const dateWindow = getPickupDateWindow();

  if (categories.length === 0 || serviceAreas.length === 0) {
    const missingCategories = categories.length === 0;
    const missingAreas = serviceAreas.length === 0;

    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="border-b border-border/70 pb-6">
          <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
            Customer pickup
          </p>
          <h1 className="type-page-heading mt-2 font-heading font-bold tracking-tight text-foreground">
            Request a pickup
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Choose your waste categories, add estimated weights and pickup
            details, then review the server-calculated fee before submitting.
          </p>
        </header>

        <section className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm shadow-foreground/5">
          <span
            aria-hidden="true"
            className="flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"
          >
            {missingCategories ? (
              <Recycle className="size-6" />
            ) : (
              <MapPin className="size-6" />
            )}
          </span>
          <h2 className="mt-4 font-heading text-lg font-semibold text-foreground">
            Pickup requests are temporarily unavailable
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            {missingCategories && missingAreas
              ? "No active waste categories or collection areas are available right now. Please check back later."
              : missingCategories
                ? "No active waste categories are available right now. Please check back later."
                : "No active collection areas are available right now. Please check back later."}
          </p>
        </section>
      </div>
    );
  }

  return (
    <RequestPickupForm
      categories={categories}
      serviceAreas={serviceAreas}
      initialDateWindow={dateWindow}
    />
  );
}
