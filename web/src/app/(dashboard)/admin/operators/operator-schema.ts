import { z } from "zod";

export const MIN_OPERATOR_PASSWORD_LENGTH = 8;
export const MAX_OPERATOR_PASSWORD_LENGTH = 128;

const bangladeshPhonePattern = /^(?:\+?88)?01[3-9]\d{8}$/;

const nameSchema = z
  .string()
  .trim()
  .min(1, "Enter the Operator's full name.");

const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter the Operator's email address.")
  .pipe(z.email("Enter a valid email address."));

const phoneNumberSchema = z
  .string()
  .trim()
  .min(1, "Enter the Operator's phone number.")
  .regex(
    bangladeshPhonePattern,
    "Enter a valid Bangladesh number, such as 01XXXXXXXXX or +8801XXXXXXXXX.",
  );

const passwordSchema = z
  .string()
  .min(1, "Enter a password for the Operator.")
  .min(
    MIN_OPERATOR_PASSWORD_LENGTH,
    `Password must be at least ${MIN_OPERATOR_PASSWORD_LENGTH} characters.`,
  )
  .max(
    MAX_OPERATOR_PASSWORD_LENGTH,
    `Password must be at most ${MAX_OPERATOR_PASSWORD_LENGTH} characters.`,
  );

export const createOperatorSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phoneNumber: phoneNumberSchema,
  password: passwordSchema,
});

export const convertCustomerPayloadSchema = z.object({
  userId: z.string().trim().min(1, "Enter the Customer user ID."),
  name: nameSchema,
  phoneNumber: phoneNumberSchema,
  password: passwordSchema,
});

export const convertCustomerSchema = convertCustomerPayloadSchema.extend({
  confirmed: z.boolean().refine((value) => value, {
    message: "Confirm that you understand how conversion works.",
  }),
});

export const updateOperatorSchema = z.object({
  name: nameSchema,
  phoneNumber: phoneNumberSchema,
});

export type CreateOperatorFormValues = z.infer<typeof createOperatorSchema>;
export type ConvertCustomerFormValues = z.infer<typeof convertCustomerSchema>;
export type UpdateOperatorFormValues = z.infer<typeof updateOperatorSchema>;
