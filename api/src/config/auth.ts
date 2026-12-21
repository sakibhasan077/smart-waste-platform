import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { bearer } from "better-auth/plugins";
import { MongoClient } from "mongodb";
import env from "./env.js";

const mongoClient = new MongoClient(env.DATABASE_URL);
const authDatabase = mongoClient.db("eco-cycle");

export const auth = betterAuth({
  database: mongodbAdapter(authDatabase, {
    client: mongoClient,
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.AUTH_SERVER_URL,
  plugins: [bearer()],
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: false,
      },
    },
  },
});
