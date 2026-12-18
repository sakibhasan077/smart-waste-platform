import { z } from "zod";

const bangladeshPhonePattern = /^(?:\+?88)?01[3-9]\d{8}$/;

export const registrationSchema = z
  .object({
    fullName: z.string().trim().min(3, "Enter your full name."),
    email: z
      .string()
      .trim()
      .min(1, "Enter your email address.")
      .pipe(z.email("Enter a valid email address.")),
    phoneNumber: z
      .string()
      .trim()
      .min(1, "Enter your phone number.")
      .max(11, "Phone number must be 11 digits.")
      .regex(
        bangladeshPhonePattern,
        "Enter a valid Bangladesh number, such as 01XXXXXXXXX or +8801XXXXXXXXX.",
      ),
    password: z
      .string()
      .min(1, "Create a password.")
      .min(8, "Use at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number.")
      .regex(/[^A-Za-z0-9]/, "Include at least one special character."),
    confirmPassword: z.string().min(1, "Confirm your password."),
    acceptedTerms: z.boolean().refine((accepted) => accepted, {
      message: "You must accept the Terms & Conditions.",
    }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type RegistrationFormValues = z.infer<typeof registrationSchema>;
