import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverEnvPath = path.resolve(__dirname, "../../.env");

dotenv.config(
  fs.existsSync(serverEnvPath) ? { path: serverEnvPath } : undefined
);

const requiredEnv = [
  "PORT",
  "MONGO_URI",
  "JWT_SECRET",
];

const missingEnv = requiredEnv.filter(
  (key) => !process.env[key]?.trim()
);

if (missingEnv.length > 0) {
  console.error("❌ Missing Environment Variables:");

  missingEnv.forEach((key) =>
    console.error(`- ${key}`)
  );

  process.exit(1);
}

const rawMongoUri = process.env.MONGO_URI.trim();
const isValidMongoUri =
  /^mongodb(?:\+srv)?:\/\/([^/@]+@)?[^/?]+/.test(rawMongoUri);

if (!isValidMongoUri) {
  console.error(
    "❌ Invalid MONGO_URI format. Expected a valid mongodb:// or mongodb+srv:// connection string."
  );

  process.exit(1);
}

const extractDbNameFromUri = (uri) => {
  const withoutScheme = uri.replace(/^mongodb(?:\+srv)?:\/\//, "");
  const atIndex = withoutScheme.lastIndexOf("@");
  const hostAndPath =
    atIndex === -1 ? withoutScheme : withoutScheme.slice(atIndex + 1);
  const slashIndex = hostAndPath.indexOf("/");

  if (slashIndex === -1) {
    return "";
  }

  const pathAndQuery = hostAndPath.slice(slashIndex + 1);
  const queryIndex = pathAndQuery.indexOf("?");
  const dbPath =
    queryIndex === -1 ? pathAndQuery : pathAndQuery.slice(0, queryIndex);

  return dbPath.trim();
};

const cleanEnvString = (value) =>
  typeof value === "string"
    ? value.trim().replace(/^(["'])(.*)\1$/, "$2").trim()
    : "";

const mongoDbName =
  process.env.MONGO_DB_NAME?.trim() ||
  extractDbNameFromUri(rawMongoUri) ||
  "vectorcv";

const env = Object.freeze({
  // Server
  port: Number(process.env.PORT),

  // Database
  mongoUri: rawMongoUri,
  mongoDbName,

  // Authentication
  jwtSecret: process.env.JWT_SECRET.trim(),

  // Gemini AI
  geminiApiKey: cleanEnvString(process.env.GEMINI_API_KEY),
  geminiModel:
    cleanEnvString(process.env.GEMINI_MODEL).replace(/^models\//i, "") ||
    "gemini-2.5-flash",
  geminiFallbackModel:
    cleanEnvString(process.env.GEMINI_FALLBACK_MODEL).replace(/^models\//i, "") ||
    "gemini-3.5-flash-lite",

  // Environment
  nodeEnv:
    process.env.NODE_ENV?.trim() || "development",

  // Frontend URL
  clientUrl:
    process.env.CLIENT_URL?.trim() ||
    "http://localhost:5173",
});

export default env;
