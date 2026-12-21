import dotenv from "dotenv";

dotenv.config();

interface EnvConfig {
  PORT: number;
  NODE_ENV: "development" | "production" | "test";
  DATABASE_URL: string;
  BETTER_AUTH_SECRET: string;
  AUTH_SERVER_URL: string;
  FRONTEND_URL: string;
  IMGBB_API_KEY?: string;
}

const requiredEnv = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const requiredOrigin = (name: string, nodeEnv: EnvConfig["NODE_ENV"]): string => {
  const value = requiredEnv(name);
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid absolute HTTP(S) origin`);
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new Error(`${name} must be a valid absolute HTTP(S) origin`);
  }

  if (nodeEnv === "production" && url.protocol !== "https:") {
    throw new Error(`${name} must use HTTPS in production`);
  }

  return url.origin;
};

const nodeEnvValue = process.env.NODE_ENV || "development";
if (!["development", "production", "test"].includes(nodeEnvValue)) {
  throw new Error("NODE_ENV must be development, production, or test");
}
const nodeEnv = nodeEnvValue as EnvConfig["NODE_ENV"];

const env: EnvConfig = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: nodeEnv,
  DATABASE_URL: requiredEnv("MONGODB_URI"),
  BETTER_AUTH_SECRET: requiredEnv("BETTER_AUTH_SECRET"),
  AUTH_SERVER_URL: requiredOrigin("AUTH_SERVER_URL", nodeEnv),
  FRONTEND_URL: requiredOrigin("FRONTEND_URL", nodeEnv),
  IMGBB_API_KEY: process.env.IMGBB_API_KEY as string,
};
export default env;
