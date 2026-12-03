import cors from "cors";
import env from "./env.js";
import logger from "./logger.js";

const normalizeOrigin = (value = "") => value.trim().replace(/\/+$/, "");

const configuredOrigins = (env.clientUrl || "")
  .split(",")
  .map(normalizeOrigin)
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    ...configuredOrigins,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ])
);

const vercelOriginPattern =
  /^https:\/\/ats-resume-analyzer-gg6v(?:-[a-z0-9-]+)?\.vercel\.app$/i;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = normalizeOrigin(origin);

    const isAllowed =
      allowedOrigins.includes(normalizedOrigin) ||
      vercelOriginPattern.test(normalizedOrigin);

    if (isAllowed) {
      return callback(null, true);
    }

    logger.error("CORS blocked origin:", origin);
    return callback(new Error("CORS policy: Origin not allowed"));
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
  ],

  optionsSuccessStatus: 204,
};

export default cors(corsOptions);
