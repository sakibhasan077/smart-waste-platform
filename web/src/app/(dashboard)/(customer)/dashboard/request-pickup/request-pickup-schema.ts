import { z } from "zod";
import { REQUEST_TIME_SLOTS } from "@/types/collection-request";
import type {
  CollectionRequestInput,
  CollectionRequestPreview,
} from "@/types/collection-request";
import {
  ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
  ALLOWED_IMAGE_TYPES,
  ITEM_DESCRIPTION_MAX_LENGTH,
  MAX_CATEGORIES_PER_REQUEST,
  MAX_IMAGE_SIZE_BYTES,
  MAX_WEIGHT_DECIMALS,
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  PICKUP_ADDRESS_MAX_LENGTH,
  isDateOnlyString,
  isPickupDateWithinWindow,
} from "./request-pickup-format";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const hasAtMostTwoDecimals = (value: number): boolean =>
  Number(value.toFixed(MAX_WEIGHT_DECIMALS)) === value;

export const estimatedWeightSchema = z
  .number({ error: "Enter an estimated weight." })
  .finite("Enter a valid estimated weight.")
  .min(MIN_WEIGHT_KG, `Weight must be at least ${MIN_WEIGHT_KG} kg.`)
  .max(MAX_WEIGHT_KG, `Weight must be at most ${MAX_WEIGHT_KG} kg.`)
  .refine(
    hasAtMostTwoDecimals,
    `Weight can have at most ${MAX_WEIGHT_DECIMALS} decimal places.`,
  );

export const serviceAreaIdSchema = z
  .string()
  .trim()
  .min(1, "Choose a collection area.")
  .regex(OBJECT_ID_PATTERN, "Choose a valid collection area.");

export const pickupAddressSchema = z
  .string()
  .trim()
  .min(1, "Enter the pickup address.")
  .max(
    PICKUP_ADDRESS_MAX_LENGTH,
    `Pickup address must be at most ${PICKUP_ADDRESS_MAX_LENGTH} characters.`,
  );

export const preferredPickupDateSchema = z
  .string()
  .trim()
  .min(1, "Choose a pickup date.")
  .regex(DATE_ONLY_PATTERN, "Enter a valid pickup date.")
  .refine(isDateOnlyString, "Enter a valid pickup date.")
  .refine(
    (value) => isPickupDateWithinWindow(value),
    "Choose a date from tomorrow through 30 days ahead (Asia/Dhaka).",
  );

export const preferredTimeSlotSchema = z.enum(REQUEST_TIME_SLOTS, {
  error: "Choose a preferred time slot.",
});

const itemDescriptionInputSchema = z
  .string()
  .trim()
  .max(
    ITEM_DESCRIPTION_MAX_LENGTH,
    `Item description must be at most ${ITEM_DESCRIPTION_MAX_LENGTH} characters.`,
  )
  .optional();

const additionalInstructionsInputSchema = z
  .string()
  .trim()
  .max(
    ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
    `Additional instructions must be at most ${ADDITIONAL_INSTRUCTIONS_MAX_LENGTH} characters.`,
  )
  .optional();

const addDuplicateItemIssues = (
  items: Array<{ categoryId: string; imageId?: string }>,
  ctx: z.RefinementCtx,
): void => {
  const seenCategoryIds = new Set<string>();
  const seenImageIds = new Set<string>();

  items.forEach((item, index) => {
    if (seenCategoryIds.has(item.categoryId)) {
      ctx.addIssue({
        code: "custom",
        message: "Each category may appear only once per request.",
        path: [index, "categoryId"],
      });
    } else {
      seenCategoryIds.add(item.categoryId);
    }

    if (item.imageId) {
      if (seenImageIds.has(item.imageId)) {
        ctx.addIssue({
          code: "custom",
          message: "Each image may be attached to only one category.",
          path: [index, "imageId"],
        });
      } else {
        seenImageIds.add(item.imageId);
      }
    }
  });
};

export const collectionRequestItemInputSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .regex(OBJECT_ID_PATTERN, "Choose a valid waste category."),
  estimatedWeight: estimatedWeightSchema,
  description: itemDescriptionInputSchema,
  imageId: z
    .string()
    .trim()
    .regex(OBJECT_ID_PATTERN, "Choose a valid uploaded image.")
    .optional(),
});

export const collectionRequestInputSchema = z.object({
  serviceAreaId: serviceAreaIdSchema,
  items: z
    .array(collectionRequestItemInputSchema)
    .min(1, "Select at least one waste category.")
    .max(
      MAX_CATEGORIES_PER_REQUEST,
      `You can include up to ${MAX_CATEGORIES_PER_REQUEST} categories per request.`,
    )
    .superRefine(addDuplicateItemIssues),
  pickupAddress: pickupAddressSchema,
  preferredPickupDate: preferredPickupDateSchema,
  preferredTimeSlot: preferredTimeSlotSchema,
  additionalInstructions: additionalInstructionsInputSchema,
});

export type ParsedCollectionRequestInput = z.infer<
  typeof collectionRequestInputSchema
>;

export const normalizeCollectionRequestInput = (
  input: ParsedCollectionRequestInput,
): CollectionRequestInput => ({
  serviceAreaId: input.serviceAreaId,
  items: input.items.map((item) => ({
    categoryId: item.categoryId,
    estimatedWeight: item.estimatedWeight,
    ...(item.description ? { description: item.description } : {}),
    ...(item.imageId ? { imageId: item.imageId } : {}),
  })),
  pickupAddress: input.pickupAddress,
  preferredPickupDate: input.preferredPickupDate,
  preferredTimeSlot: input.preferredTimeSlot,
  ...(input.additionalInstructions
    ? { additionalInstructions: input.additionalInstructions }
    : {}),
});

export const MAX_REVIEW_TOKEN_LENGTH = 50_000;
export const MAX_IDEMPOTENCY_KEY_LENGTH = 200;

const formImageSchema = z
  .instanceof(File, { error: "Choose a valid image." })
  .refine(
    (file) => (ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type),
    "Use a JPEG, PNG, or WebP image.",
  )
  .refine((file) => file.size > 0, "Choose a non-empty image.")
  .refine(
    (file) => file.size <= MAX_IMAGE_SIZE_BYTES,
    "Image must be 5 MB or smaller.",
  );

const requestPickupItemFormSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .regex(OBJECT_ID_PATTERN, "Choose a valid waste category."),
  estimatedWeight: estimatedWeightSchema,
  description: z
    .string()
    .trim()
    .max(
      ITEM_DESCRIPTION_MAX_LENGTH,
      `Item description must be at most ${ITEM_DESCRIPTION_MAX_LENGTH} characters.`,
    ),
  image: formImageSchema.nullable(),
});

export const requestPickupFormSchema = z.object({
  items: z
    .array(requestPickupItemFormSchema)
    .min(1, "Select at least one waste category.")
    .max(
      MAX_CATEGORIES_PER_REQUEST,
      `You can include up to ${MAX_CATEGORIES_PER_REQUEST} categories per request.`,
    )
    .superRefine(addDuplicateItemIssues),
  serviceAreaId: serviceAreaIdSchema,
  pickupAddress: pickupAddressSchema,
  preferredPickupDate: preferredPickupDateSchema,
  preferredTimeSlot: preferredTimeSlotSchema,
  additionalInstructions: z
    .string()
    .trim()
    .max(
      ADDITIONAL_INSTRUCTIONS_MAX_LENGTH,
      `Additional instructions must be at most ${ADDITIONAL_INSTRUCTIONS_MAX_LENGTH} characters.`,
    ),
});

export type RequestPickupFormValues = z.infer<typeof requestPickupFormSchema>;
export type RequestPickupFormItemValues = RequestPickupFormValues["items"][number];

export const buildCollectionRequestInput = (
  values: RequestPickupFormValues,
  imageIdsByCategoryId: Readonly<Record<string, string>>,
): CollectionRequestInput => ({
  serviceAreaId: values.serviceAreaId,
  items: values.items.map((item) => {
    const imageId = imageIdsByCategoryId[item.categoryId];
    return {
      categoryId: item.categoryId,
      estimatedWeight: item.estimatedWeight,
      ...(item.description ? { description: item.description } : {}),
      ...(imageId ? { imageId } : {}),
    };
  }),
  pickupAddress: values.pickupAddress,
  preferredPickupDate: values.preferredPickupDate,
  preferredTimeSlot: values.preferredTimeSlot,
  ...(values.additionalInstructions
    ? { additionalInstructions: values.additionalInstructions }
    : {}),
});

export const buildCollectionRequestInputFromPreview = (
  preview: CollectionRequestPreview,
): CollectionRequestInput => ({
  serviceAreaId: preview.serviceArea._id,
  items: preview.items.map((item) => ({
    categoryId: item.categoryId,
    estimatedWeight: item.estimatedWeight,
    ...(item.description ? { description: item.description } : {}),
    ...(item.imageId ? { imageId: item.imageId } : {}),
  })),
  pickupAddress: preview.pickupAddress,
  preferredPickupDate: preview.preferredPickupDate,
  preferredTimeSlot: preview.preferredTimeSlot,
  ...(preview.additionalInstructions
    ? { additionalInstructions: preview.additionalInstructions }
    : {}),
});
