"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardPlus,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  useForm,
  useWatch,
  type FieldErrors,
} from "react-hook-form";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import type { PublicCategory } from "@/types/category";
import type { PublicServiceArea } from "@/types/service-area";
import type {
  CollectionRequest,
  CollectionRequestInput,
  CollectionRequestPreview,
} from "@/types/collection-request";
import {
  createCollectionRequestAction,
  previewCollectionRequestAction,
  uploadCollectionRequestImageAction,
} from "./actions";
import { RequestPickupCategoryStep } from "./request-pickup-category-step";
import {
  MAX_CATEGORIES_PER_REQUEST,
  getPickupDateWindow,
} from "./request-pickup-format";
import { RequestPickupItemRow } from "./request-pickup-item-row";
import { RequestPickupPickupStep } from "./request-pickup-pickup-step";
import { RequestPickupReviewDialog } from "./request-pickup-review-dialog";
import {
  buildCollectionRequestInput,
  buildCollectionRequestInputFromPreview,
  requestPickupFormSchema,
  type RequestPickupFormValues,
} from "./request-pickup-schema";
import { RequestPickupSuccess } from "./request-pickup-success";

const REVIEW_STEPS = [
  { label: "Categories", shortLabel: "Categories" },
  { label: "Item details", shortLabel: "Items" },
  { label: "Pickup info", shortLabel: "Pickup" },
  { label: "Review & submit", shortLabel: "Review" },
] as const;

const CATALOG_CONFLICT_CODES = new Set([
  "CATEGORY_NOT_FOUND",
  "CATEGORY_INACTIVE",
  "SERVICE_AREA_NOT_FOUND",
  "SERVICE_AREA_INACTIVE",
]);

/**
 * Create failures where the backend definitively rejected the attempt before
 * committing a request. Any other failure (network/timeout, unexpected
 * response, 5xx, REQUEST_IN_PROGRESS, or an unknown code) is ambiguous and
 * must keep the exact idempotency key and payload paired for replay.
 */
const DEFINITIVE_CREATE_FAILURE_CODES = new Set([
  "VALIDATION_ERROR",
  "REVIEW_TOKEN_INVALID",
  "REVIEW_EXPIRED",
  "REVIEW_STALE",
  "AUTH_REQUIRED",
  "FORBIDDEN",
  "CUSTOMER_PROFILE_INCOMPLETE",
  "ACCOUNT_DEACTIVATED",
  "CATEGORY_NOT_FOUND",
  "CATEGORY_INACTIVE",
  "SERVICE_AREA_NOT_FOUND",
  "SERVICE_AREA_INACTIVE",
  "IMAGE_INVALID",
  "IMAGE_UNAVAILABLE",
  "IDEMPOTENCY_KEY_REQUIRED",
  "IDEMPOTENCY_CONFLICT",
]);

const isAmbiguousCreateFailure = (code: string | undefined): boolean =>
  !code || !DEFINITIVE_CREATE_FAILURE_CODES.has(code);

interface SubmissionAttempt {
  idempotencyKey: string;
  request: CollectionRequestInput;
  reviewToken: string;
}

const createEmptyFormValues = (): RequestPickupFormValues => ({
  items: [],
  serviceAreaId: "",
  pickupAddress: "",
  preferredPickupDate: "",
  preferredTimeSlot: "" as RequestPickupFormValues["preferredTimeSlot"],
  additionalInstructions: "",
});

const createSubmissionKey = (): string => {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random()
    .toString(36)
    .slice(2)}`;
};

const getArrayError = (error: unknown): string | undefined => {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const candidate = error as {
    message?: unknown;
    root?: { message?: unknown };
  };
  if (typeof candidate.message === "string" && candidate.message) {
    return candidate.message;
  }
  if (
    candidate.root &&
    typeof candidate.root.message === "string" &&
    candidate.root.message
  ) {
    return candidate.root.message;
  }
  return undefined;
};

const focusFirstInvalidField = () => {
  requestAnimationFrame(() => {
    const invalidField =
      document.querySelector<HTMLElement>(
        "#request-pickup-form [aria-invalid='true']",
      ) ??
      document.querySelector<HTMLElement>(
        "#request-pickup-form input[name='preferredTimeSlot']",
      );
    invalidField?.focus();
  });
};

const buildItemRowError = (
  error:
    | {
        categoryId?: { message?: string };
        estimatedWeight?: { message?: string };
        description?: { message?: string };
        image?: { message?: string };
      }
    | undefined,
) => ({
  categoryId: error?.categoryId?.message,
  estimatedWeight: error?.estimatedWeight?.message,
  description: error?.description?.message,
  image: error?.image?.message,
});

export function RequestPickupForm({
  categories,
  serviceAreas,
  initialDateWindow,
}: {
  categories: PublicCategory[];
  serviceAreas: PublicServiceArea[];
  initialDateWindow: { minDate: string; maxDate: string };
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [dateWindow, setDateWindow] = useState(initialDateWindow);
  const [formError, setFormError] = useState<string | null>(null);
  const [prepareStatus, setPrepareStatus] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [preview, setPreview] = useState<CollectionRequestPreview | null>(null);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [dialogRetryable, setDialogRetryable] = useState(false);
  const [dialogNeedsFreshReview, setDialogNeedsFreshReview] = useState(false);
  const [hasUnresolvedSubmission, setHasUnresolvedSubmission] = useState(false);
  const [submittedRequest, setSubmittedRequest] =
    useState<CollectionRequest | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const uploadCacheRef = useRef(
    new Map<string, { file: File; imageId: string }>(),
  );
  const submissionAttemptRef = useRef<SubmissionAttempt | null>(null);
  const unresolvedSubmissionRef = useRef(false);
  const submitLockRef = useRef(false);
  const previousStepRef = useRef(step);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    setValue,
    getValues,
    setError,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm<RequestPickupFormValues>({
    resolver: zodResolver(requestPickupFormSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: createEmptyFormValues(),
  });

  function setSubmissionUnresolved(unresolved: boolean) {
    unresolvedSubmissionRef.current = unresolved;
    setHasUnresolvedSubmission(unresolved);
  }

  function clearSubmissionAttempt() {
    submissionAttemptRef.current = null;
    setSubmissionUnresolved(false);
  }

  function getOrCreateSubmissionAttempt(
    currentPreview: CollectionRequestPreview,
  ): SubmissionAttempt {
    if (submissionAttemptRef.current) {
      return submissionAttemptRef.current;
    }

    const attempt: SubmissionAttempt = {
      idempotencyKey: createSubmissionKey(),
      request: buildCollectionRequestInputFromPreview(currentPreview),
      reviewToken: currentPreview.reviewToken,
    };
    submissionAttemptRef.current = attempt;
    return attempt;
  }

  const watchedItems = useWatch({ control, name: "items" }) ?? [];
  const watchedServiceAreaId = useWatch({ control, name: "serviceAreaId" });
  const categoryById = new Map(
    categories.map((category) => [category._id, category]),
  );
  const serviceAreaIds = new Set(
    serviceAreas.map((serviceArea) => serviceArea._id),
  );
  const validSelectedItemsCount = watchedItems.filter((item) =>
    categoryById.has(item.categoryId),
  ).length;
  const unavailableSelectedCount =
    watchedItems.length - validSelectedItemsCount;
  const selectedCategoryIds = watchedItems
    .filter((item) => categoryById.has(item.categoryId))
    .map((item) => item.categoryId);
  const unavailableServiceArea =
    Boolean(watchedServiceAreaId) &&
    !serviceAreaIds.has(watchedServiceAreaId);

  useEffect(() => {
    if (previousStepRef.current === step) {
      return;
    }

    previousStepRef.current = step;
    document.getElementById("pickup-step-heading")?.focus();
  }, [step]);

  function pruneUnavailableItems(): boolean {
    const current = getValues("items");
    const nextItems = current.filter((item) =>
      categoryById.has(item.categoryId),
    );
    if (nextItems.length === current.length) {
      return false;
    }

    for (const item of current) {
      if (!categoryById.has(item.categoryId)) {
        uploadCacheRef.current.delete(item.categoryId);
      }
    }
    setValue("items", nextItems, {
      shouldDirty: true,
      shouldValidate: false,
    });
    clearErrors("items");
    setFormError(
      "Some selected categories are no longer available and were removed. Please review your selections.",
    );
    toast.error("A selected category is no longer available.");
    return true;
  }

  function removeItem(index: number) {
    if (unresolvedSubmissionRef.current) return;
    const current = getValues("items");
    const removedItem = current[index];
    if (removedItem) {
      uploadCacheRef.current.delete(removedItem.categoryId);
    }
    const nextItems = current.filter((_, itemIndex) => itemIndex !== index);
    setValue("items", nextItems, {
      shouldDirty: true,
      shouldValidate: false,
    });
    clearErrors("items");
  }

  function toggleCategory(categoryId: string) {
    if (isPreparing || isSubmitting || unresolvedSubmissionRef.current) return;

    const current = getValues("items");
    const existingIndex = current.findIndex(
      (item) => item.categoryId === categoryId,
    );
    if (existingIndex >= 0) {
      removeItem(existingIndex);
      return;
    }
    if (current.length >= MAX_CATEGORIES_PER_REQUEST) {
      toast.error(
        `You can include up to ${MAX_CATEGORIES_PER_REQUEST} categories per request.`,
      );
      return;
    }

    setValue(
      "items",
      [
        ...current,
        {
          categoryId,
          estimatedWeight: Number.NaN,
          description: "",
          image: null,
        },
      ],
      { shouldDirty: true, shouldValidate: false },
    );
    clearErrors("items");
    setFormError(null);
  }

  function continueFromCategories() {
    if (isPreparing || isSubmitting) return;

    const pruned = pruneUnavailableItems();
    if (pruned && getValues("items").length > 0) {
      return;
    }

    if (getValues("items").length === 0) {
      setError("items", {
        type: "manual",
        message: "Select at least one waste category.",
      });
      toast.error("Select at least one waste category.");
      return;
    }

    clearErrors("items");
    setFormError(null);
    setStep(1);
  }

  async function continueFromItems() {
    if (isPreparing || isSubmitting) return;

    if (pruneUnavailableItems()) {
      if (getValues("items").length === 0) {
        setStep(0);
      }
      return;
    }

    const isValid = await trigger("items");
    if (!isValid) {
      toast.error("Please fix the highlighted item details.");
      focusFirstInvalidField();
      return;
    }

    setFormError(null);
    setDateWindow(getPickupDateWindow());
    setStep(2);
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPreparing || isSubmitting || unresolvedSubmissionRef.current) return;

    if (step === 0) {
      continueFromCategories();
      return;
    }
    if (step === 1) {
      void continueFromItems();
      return;
    }
    if (step === 2) {
      setDateWindow(getPickupDateWindow());
      void handleSubmit(prepareReview, handleInvalidSubmit)();
    }
  }

  function handleInvalidSubmit(formErrors: FieldErrors<RequestPickupFormValues>) {
    toast.error("Please review the highlighted fields before continuing.");
    if (formErrors.items) {
      setStep(1);
      focusFirstInvalidField();
      return;
    }
    focusFirstInvalidField();
  }

  function handleBack() {
    if (
      isPreparing ||
      isSubmitting ||
      unresolvedSubmissionRef.current ||
      step === 0
    ) {
      return;
    }
    setFormError(null);
    setStep((currentStep) => Math.max(0, currentStep - 1));
  }

  async function prepareReview(values: RequestPickupFormValues) {
    if (isPreparing || isSubmitting || unresolvedSubmissionRef.current) return;

    if (pruneUnavailableItems()) {
      setStep(getValues("items").length === 0 ? 0 : 1);
      return;
    }

    if (!serviceAreaIds.has(values.serviceAreaId)) {
      setValue("serviceAreaId", "", {
        shouldDirty: true,
        shouldValidate: false,
      });
      setFormError(
        "Your selected collection area is no longer available. Please choose another area.",
      );
      toast.error("Your selected collection area is no longer available.");
      setStep(2);
      return;
    }

    setIsPreparing(true);
    setFormError(null);
    setPrepareStatus("Checking selected photos…");

    try {
      const uploads: Array<{ categoryId: string; image: File }> = [];
      for (const item of values.items) {
        if (!item.image) continue;
        const cached = uploadCacheRef.current.get(item.categoryId);
        if (!cached || cached.file !== item.image) {
          uploads.push({ categoryId: item.categoryId, image: item.image });
        }
      }

      for (let index = 0; index < uploads.length; index += 1) {
        const upload = uploads[index];
        const categoryName =
          categoryById.get(upload.categoryId)?.name ?? "waste";
        setPrepareStatus(
          `Uploading ${categoryName} photo (${index + 1} of ${uploads.length})…`,
        );
        const uploadData = new FormData();
        uploadData.append(
          "image",
          upload.image,
          upload.image.name || "waste-image",
        );
        const uploadResult =
          await uploadCollectionRequestImageAction(uploadData);
        if (!uploadResult.success) {
          const message =
            uploadResult.message ||
            "Unable to upload the selected photo. Please try again.";
          setFormError(message);
          toast.error(message);
          return;
        }
        uploadCacheRef.current.set(upload.categoryId, {
          file: upload.image,
          imageId: uploadResult.data.imageId,
        });
      }

      const imageIdsByCategoryId: Record<string, string> = {};
      for (const item of values.items) {
        if (!item.image) continue;
        const cached = uploadCacheRef.current.get(item.categoryId);
        if (cached && cached.file === item.image) {
          imageIdsByCategoryId[item.categoryId] = cached.imageId;
        }
      }

      const hasUnresolvedImage = values.items.some(
        (item) => item.image && !imageIdsByCategoryId[item.categoryId],
      );
      if (hasUnresolvedImage) {
        const message =
          "Unable to finish uploading the selected photos. Please try again.";
        setFormError(message);
        toast.error(message);
        return;
      }

      setPrepareStatus("Calculating your server-priced review…");
      const previewResult = await previewCollectionRequestAction(
        buildCollectionRequestInput(values, imageIdsByCategoryId),
      );
      if (!previewResult.success) {
        toast.error(previewResult.message);
        if (
          previewResult.code === "IMAGE_INVALID" ||
          previewResult.code === "IMAGE_UNAVAILABLE"
        ) {
          uploadCacheRef.current.clear();
          setFormError(
            `${previewResult.message} Please check the selected photos and continue to review again.`,
          );
          setStep(1);
          return;
        }
        setFormError(previewResult.message);
        if (
          previewResult.code &&
          CATALOG_CONFLICT_CODES.has(previewResult.code)
        ) {
          setStep(previewResult.code.startsWith("CATEGORY") ? 0 : 2);
          router.refresh();
        }
        return;
      }

      clearSubmissionAttempt();
      setPreview(previewResult.data);
      setDialogError(null);
      setDialogRetryable(false);
      setDialogNeedsFreshReview(false);
      setStep(3);
      setIsReviewOpen(true);
    } catch {
      const message =
        "Unable to prepare your request review. Check your connection and try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setIsPreparing(false);
      setPrepareStatus(null);
    }
  }

  function leaveReviewForEditing(
    targetStep: number,
    errorMessage: string | null,
  ) {
    if (unresolvedSubmissionRef.current) return;
    setIsReviewOpen(false);
    setPreview(null);
    clearSubmissionAttempt();
    setDialogError(null);
    setDialogRetryable(false);
    setDialogNeedsFreshReview(false);
    setFormError(errorMessage);
    setStep(targetStep);
  }

  function handleDialogFailure(
    code: string | undefined,
    message: string,
  ) {
    if (
      code === "REVIEW_EXPIRED" ||
      code === "REVIEW_STALE" ||
      code === "REVIEW_TOKEN_INVALID" ||
      code === "IDEMPOTENCY_CONFLICT"
    ) {
      clearSubmissionAttempt();
      setDialogError(message);
      setDialogRetryable(false);
      setDialogNeedsFreshReview(true);
      return;
    }

    if (code === "IMAGE_INVALID" || code === "IMAGE_UNAVAILABLE") {
      uploadCacheRef.current.clear();
      leaveReviewForEditing(
        1,
        `${message} Please check the selected photos and continue to review again.`,
      );
      toast.error(message);
      return;
    }

    if (code && CATALOG_CONFLICT_CODES.has(code)) {
      leaveReviewForEditing(
        code.startsWith("CATEGORY") ? 0 : 2,
        `${message}. The available options were refreshed. Please review your selections and try again.`,
      );
      router.refresh();
      toast.error(message);
      return;
    }

    if (code === "VALIDATION_ERROR") {
      leaveReviewForEditing(2, message);
      toast.error(message);
      return;
    }

    setDialogError(message);
    setDialogRetryable(true);
    setDialogNeedsFreshReview(false);
  }

  async function refreshReview(currentPreview: CollectionRequestPreview) {
    if (unresolvedSubmissionRef.current) return;
    const result = await previewCollectionRequestAction(
      buildCollectionRequestInputFromPreview(currentPreview),
    );
    if (result.success) {
      clearSubmissionAttempt();
      setPreview(result.data);
      setDialogError(null);
      setDialogRetryable(false);
      setDialogNeedsFreshReview(false);
      toast.success("Review refreshed with current pricing.");
      return;
    }

    if (result.code && CATALOG_CONFLICT_CODES.has(result.code)) {
      leaveReviewForEditing(
        result.code.startsWith("CATEGORY") ? 0 : 2,
        `${result.message}. The available options were refreshed. Please review your selections and try again.`,
      );
      router.refresh();
      toast.error(result.message);
      return;
    }

    if (result.code === "IMAGE_INVALID" || result.code === "IMAGE_UNAVAILABLE") {
      uploadCacheRef.current.clear();
      leaveReviewForEditing(
        1,
        `${result.message} Please check the selected photos and continue to review again.`,
      );
      toast.error(result.message);
      return;
    }

    if (result.code === "VALIDATION_ERROR") {
      leaveReviewForEditing(2, result.message);
      toast.error(result.message);
      return;
    }

    setDialogError(result.message);
    setDialogNeedsFreshReview(true);
    setDialogRetryable(false);
  }

  function closeReview() {
    if (isSubmitting || isPreparing || unresolvedSubmissionRef.current) return;
    leaveReviewForEditing(2, null);
  }

  async function handleConfirmReview() {
    if (submitLockRef.current || isPreparing) return;
    const currentPreview = preview;
    if (!currentPreview) return;

    if (dialogNeedsFreshReview) {
      if (unresolvedSubmissionRef.current) return;
      submitLockRef.current = true;
      setIsSubmitting(true);
      setDialogError(null);
      try {
        await refreshReview(currentPreview);
      } catch {
        setDialogError(
          "Unable to refresh your review. Check your connection and try again.",
        );
        setDialogNeedsFreshReview(true);
        setDialogRetryable(false);
      } finally {
        submitLockRef.current = false;
        setIsSubmitting(false);
      }
      return;
    }

    const retryingUnresolved = unresolvedSubmissionRef.current;
    if (retryingUnresolved && !submissionAttemptRef.current) {
      setDialogError(
        "Unable to confirm your previous submission. Retry to check whether it was received.",
      );
      setDialogRetryable(true);
      setDialogNeedsFreshReview(false);
      return;
    }

    if (!retryingUnresolved) {
      const expiresAt = new Date(currentPreview.reviewExpiresAt).getTime();
      if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
        clearSubmissionAttempt();
        setDialogError(
          "This pricing review has expired. Refresh the review to get current pricing before submitting.",
        );
        setDialogRetryable(false);
        setDialogNeedsFreshReview(true);
        return;
      }
    }

    const attempt = getOrCreateSubmissionAttempt(currentPreview);

    submitLockRef.current = true;
    setIsSubmitting(true);
    setDialogError(null);

    try {
      const result = await createCollectionRequestAction({
        request: attempt.request,
        reviewToken: attempt.reviewToken,
        idempotencyKey: attempt.idempotencyKey,
      });

      if (result.success) {
        toast.success(
          result.replayed
            ? "Your pickup request was already submitted."
            : "Pickup request submitted successfully.",
        );
        setIsReviewOpen(false);
        setPreview(null);
        clearSubmissionAttempt();
        setDialogError(null);
        setDialogRetryable(false);
        setDialogNeedsFreshReview(false);
        setFormError(null);
        setSubmittedRequest(result.data);
        return;
      }

      if (isAmbiguousCreateFailure(result.code)) {
        setSubmissionUnresolved(true);
        setDialogError(result.message);
        setDialogRetryable(true);
        setDialogNeedsFreshReview(false);
        return;
      }

      setSubmissionUnresolved(false);
      handleDialogFailure(result.code, result.message);
    } catch {
      setSubmissionUnresolved(true);
      setDialogError(
        "We could not confirm whether your request was received. Retry to check the original submission before editing.",
      );
      setDialogRetryable(true);
      setDialogNeedsFreshReview(false);
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  function handleStartAnother() {
    uploadCacheRef.current.clear();
    clearSubmissionAttempt();
    submitLockRef.current = false;
    reset(createEmptyFormValues());
    setSubmittedRequest(null);
    setPreview(null);
    setIsReviewOpen(false);
    setStep(0);
    setFormError(null);
    setDialogError(null);
    setDialogRetryable(false);
    setDialogNeedsFreshReview(false);
    setDateWindow(getPickupDateWindow());
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  }

  if (submittedRequest) {
    return (
      <RequestPickupSuccess
        request={submittedRequest}
        onStartAnother={handleStartAnother}
      />
    );
  }

  const itemsRootError = getArrayError(errors.items);
  const primaryButtonLabel = isPreparing
    ? "Preparing review…"
    : step === 0
      ? "Continue to item details"
      : step === 1
        ? "Continue to pickup info"
        : "Review pricing & request";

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

      <ol
        aria-label="Request pickup progress"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {REVIEW_STEPS.map((reviewStep, index) => {
          const isCompleted = index < step;
          const isCurrent = index === step;

          return (
            <li
              key={reviewStep.label}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                isCurrent
                  ? "border-primary/30 bg-primary/6"
                  : isCompleted
                    ? "border-border bg-card"
                    : "border-border/70 bg-card/60"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isCompleted || isCurrent
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {isCompleted ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Step {index + 1}
                </span>
                <span
                  className={`block truncate text-sm font-semibold ${
                    isCurrent || isCompleted
                      ? "text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {reviewStep.label}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
        <form
          id="request-pickup-form"
          ref={formRef}
          onSubmit={handleFormSubmit}
          noValidate
        >
          <div className="p-5 sm:p-6 lg:p-8">
            {formError ? (
              <div
                role="alert"
                className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4.5 shrink-0"
                />
                <p className="leading-6">{formError}</p>
              </div>
            ) : null}

            {step === 0 ? (
              <RequestPickupCategoryStep
                categories={categories}
                selectedCategoryIds={selectedCategoryIds}
                disabled={isPreparing}
                error={itemsRootError}
                onToggle={toggleCategory}
              />
            ) : null}

            {step === 1 ? (
              <div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2
                      id="pickup-step-heading"
                      tabIndex={-1}
                      className="font-heading text-xl font-bold tracking-tight text-foreground outline-none"
                    >
                      Item weight, description & photos
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Estimate the weight for each selected category. Photos are
                      optional and uploaded only when you continue to review.
                    </p>
                  </div>
                  <p className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                    {validSelectedItemsCount} of {MAX_CATEGORIES_PER_REQUEST}{" "}
                    categories
                  </p>
                </div>

                {getArrayError(errors.items) ? (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
                  >
                    {getArrayError(errors.items)}
                  </p>
                ) : null}

                {unavailableSelectedCount > 0 ? (
                  <div
                    role="alert"
                    className="mt-4 flex flex-col gap-3 rounded-xl border border-warning/25 bg-warning/8 px-4 py-3 text-sm text-foreground sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p>
                      {unavailableSelectedCount === 1
                        ? "One selected category is no longer available."
                        : `${unavailableSelectedCount} selected categories are no longer available.`}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (
                          pruneUnavailableItems() &&
                          getValues("items").length === 0
                        ) {
                          setStep(0);
                        }
                      }}
                      disabled={isPreparing}
                    >
                      Remove unavailable
                    </Button>
                  </div>
                ) : null}

                <div className="mt-5 space-y-4">
                  {watchedItems.map((item, index) => {
                    const category = categoryById.get(item.categoryId);
                    if (!category) return null;
                    const itemError = errors.items?.[index];
                    return (
                      <RequestPickupItemRow
                        key={item.categoryId}
                        category={category}
                        index={index}
                        register={register}
                        control={control}
                        error={buildItemRowError(itemError)}
                        disabled={isPreparing}
                        onRemove={() => removeItem(index)}
                      />
                    );
                  })}
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <RequestPickupPickupStep
                serviceAreas={serviceAreas}
                dateWindow={dateWindow}
                unavailableServiceArea={unavailableServiceArea}
                register={register}
                control={control}
                errors={errors}
                disabled={isPreparing}
              />
            ) : null}
          </div>

          <footer className="flex flex-col-reverse gap-3 border-t border-border/70 bg-muted/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={
                  isPreparing || isSubmitting || hasUnresolvedSubmission
                }
                className="h-11 gap-2 rounded-xl px-4"
              >
                <ArrowLeft aria-hidden="true" />
                Back
              </Button>
            ) : (
              <span aria-hidden="true" className="hidden sm:block" />
            )}

            <div className="flex flex-col items-stretch gap-2 sm:items-end">
              {isPreparing && prepareStatus ? (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {prepareStatus}
                </p>
              ) : null}
              <Button
                type="submit"
                disabled={
                  isPreparing || isSubmitting || hasUnresolvedSubmission
                }
                aria-busy={isPreparing}
                className="h-11 gap-2 rounded-xl px-5"
              >
                {isPreparing ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                ) : step === 2 ? (
                  <ShieldCheck aria-hidden="true" />
                ) : (
                  <ClipboardPlus aria-hidden="true" />
                )}
                {primaryButtonLabel}
                {!isPreparing && step < 2 ? (
                  <ArrowRight aria-hidden="true" />
                ) : null}
              </Button>
            </div>
          </footer>
        </form>
      </section>

      {preview ? (
        <RequestPickupReviewDialog
          isOpen={isReviewOpen}
          preview={preview}
          isSubmitting={isSubmitting}
          errorMessage={dialogError}
          isRetryable={dialogRetryable}
          needsFreshReview={dialogNeedsFreshReview}
          isSubmissionLocked={hasUnresolvedSubmission}
          onClose={closeReview}
          onConfirm={() => {
            void handleConfirmReview();
          }}
        />
      ) : null}
    </div>
  );
}
