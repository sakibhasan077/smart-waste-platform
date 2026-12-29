"use client";

import { LoaderCircle, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import type { Category } from "@/types/category";
import { deleteCategoryAction } from "./actions";

export function CategoryDeleteDialog({ category }: { category: Category }) {
  const router = useRouter();
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isPendingRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function closeDialog() {
    if (isPendingRef.current) return;
    setIsOpen(false);
  }

  async function handleConfirm() {
    if (isPendingRef.current) return;
    isPendingRef.current = true;
    setIsPending(true);

    try {
      const result = await deleteCategoryAction(category._id);
      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success("Category deactivated successfully.");
      setIsOpen(false);
      router.refresh();
    } catch {
      toast.error("Unable to deactivate the category. Please try again.");
    } finally {
      isPendingRef.current = false;
      setIsPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        onClick={() => setIsOpen(true)}
        aria-label={`Delete ${category.name}`}
        className="gap-2"
      >
        <Trash2 aria-hidden="true" />
        Delete
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="m-auto max-h-[min(92dvh,900px)] w-[min(92vw,480px)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-foreground/35"
        onCancel={(event) => {
          event.preventDefault();
          closeDialog();
        }}
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeDialog();
        }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4 sm:px-6">
          <div>
            <h2 id={titleId} className="font-heading text-xl font-bold">
              Deactivate Category
            </h2>
            <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
              {category.name}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close delete category dialog"
            onClick={closeDialog}
            disabled={isPending}
          >
            <X aria-hidden="true" />
          </Button>
        </header>

        <div className="space-y-3 px-5 py-5 text-sm leading-6 text-muted-foreground sm:px-6">
          <p>
            Deleting{" "}
            <span className="font-semibold text-foreground">{category.name}</span> will
            deactivate it rather than permanently remove it. The category record and its
            details are kept.
          </p>
          <p>
            Inactive categories are unavailable for new customer requests. Existing collection
            requests keep their saved category information.
          </p>
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-border/70 bg-muted/20 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <Button type="button" variant="outline" onClick={closeDialog} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={isPending}
            className="min-w-36 gap-2"
          >
            {isPending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
            {isPending ? "Deactivating…" : "Deactivate"}
          </Button>
        </footer>
      </dialog>
    </>
  );
}
