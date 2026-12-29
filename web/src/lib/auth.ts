import { betterAuth } from "better-auth";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { bearer } from "better-auth/plugins";
import { admin } from "better-auth/plugins/admin";
import { z } from "zod";
import { adminPluginOptions } from "./admin-plugin";

const client = new MongoClient(process.env.MONGODB_URI as string);
const db = client.db("eco-cycle");

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      phoneNumber: {
        type: "string",
        required: false,
        input: true,
      },
      acceptedTerms: {
        type: "boolean",
        required: false,
        input: true,
        validator: {
          input: z.literal(true, {
            error: "You must accept the Terms & Conditions.",
          }),
        },
      },
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
  plugins: [bearer(), admin(adminPluginOptions)],
});
