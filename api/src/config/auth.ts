import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins/admin";
import { bearer } from "better-auth/plugins";
import { MongoClient } from "mongodb";
import { adminPluginOptions } from "./admin-plugin.js";
import env from "./env.js";

const mongoClient = new MongoClient(env.DATABASE_URL);
const authDatabase = mongoClient.db("eco-cycle");

export const auth = betterAuth({
  database: mongodbAdapter(authDatabase, {
    client: mongoClient,
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.AUTH_SERVER_URL,
  plugins: [bearer(), admin(adminPluginOptions)],
  user: {
    additionalFields: {
      phoneNumber: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },
});
