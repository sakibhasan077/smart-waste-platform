import { z } from "zod";

export const MAX_SERVICE_AREA_NAME_LENGTH = 100;
export const MAX_SERVICE_AREA_CITY_OR_DISTRICT_LENGTH = 100;
export const MAX_SERVICE_AREA_DESCRIPTION_LENGTH = 300;

const nameSchema = z
  .string()
  .trim()
  .min(1, "Enter the area name.")
  .max(
    MAX_SERVICE_AREA_NAME_LENGTH,
    `Area name must be at most ${MAX_SERVICE_AREA_NAME_LENGTH} characters.`,
  );

const cityOrDistrictSchema = z
  .string()
  .trim()
  .min(1, "Enter the city or district.")
  .max(
    MAX_SERVICE_AREA_CITY_OR_DISTRICT_LENGTH,
    `City or district must be at most ${MAX_SERVICE_AREA_CITY_OR_DISTRICT_LENGTH} characters.`,
  );

const descriptionSchema = z
  .string()
  .trim()
  .min(1, "Enter a description.")
  .max(
    MAX_SERVICE_AREA_DESCRIPTION_LENGTH,
    `Description must be at most ${MAX_SERVICE_AREA_DESCRIPTION_LENGTH} characters.`,
  );

export const serviceAreaFormSchema = z.object({
  name: nameSchema,
  cityOrDistrict: cityOrDistrictSchema,
  description: descriptionSchema,
  isActive: z.boolean(),
});

export const createServiceAreaSchema = serviceAreaFormSchema;
export const updateServiceAreaSchema = serviceAreaFormSchema;

export type ServiceAreaFormValues = z.infer<typeof serviceAreaFormSchema>;
