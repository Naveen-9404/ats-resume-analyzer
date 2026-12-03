import mongoose from "mongoose";
import env from "./env.js";
import logger from "./logger.js";

const DEFAULT_SERVER_SELECTION_TIMEOUT_MS = 10000;

const collectShardMessages = (error) => {
  const servers = error?.reason?.servers;
  if (!(servers instanceof Map)) {
    return [];
  }

  const messages = [];
  for (const [, desc] of servers.entries()) {
    if (desc?.error?.message) {
      messages.push(desc.error.message);
    }
  }
  return messages;
};

const getMongoDiagnosticHint = (error) => {
  const message = error?.message || "";
  const shardMessages = collectShardMessages(error);
  const combined = [message, ...shardMessages].join(" ");

  if (
    error?.code === 18 ||
    error?.codeName === "AuthenticationFailed" ||
    /bad auth|authentication failed/i.test(combined)
  ) {
    return "Authentication failed: verify MongoDB database username/password in MONGO_URI (URL-encode special characters) and confirm authSource.";
  }

  if (error?.name === "MongoParseError") {
    return "Invalid MONGO_URI syntax: verify the mongodb+srv:// or mongodb:// scheme, hosts, and query parameters.";
  }

  if (/ENOTFOUND|EAI_AGAIN/i.test(combined)) {
    return "DNS resolution failed for MongoDB host(s): check internet/DNS connectivity, verify the Atlas cluster hostname, and confirm the cluster is active.";
  }

  if (
    error?.name === "MongooseServerSelectionError" ||
    error?.name === "MongoNetworkError" ||
    /ETIMEDOUT|ECONNREFUSED|ReplicaSetNoPrimary|whitelist/i.test(combined)
  ) {
    return "Unable to reach MongoDB servers: verify your IP/Render outbound IPs are allowed in the Atlas Network Access allowlist and check network/firewall access.";
  }

  return "Verify MONGO_URI, MONGO_DB_NAME, network connectivity, and MongoDB Atlas cluster status.";
};

const connectDatabase = async () => {
  try {
    mongoose.set("strictQuery", true);

    await mongoose.connect(env.mongoUri, {
      dbName: env.mongoDbName,
      serverSelectionTimeoutMS: DEFAULT_SERVER_SELECTION_TIMEOUT_MS,
    });

    logger.success(
      `MongoDB connected successfully (database: ${mongoose.connection.name || env.mongoDbName})`
    );
  } catch (error) {
    const hint = getMongoDiagnosticHint(error);

    logger.error("Failed to connect to MongoDB", {
      name: error?.name || "Error",
      code: error?.code || null,
      message: error?.message || "Unknown MongoDB connection error",
      hint,
    });

    process.exit(1);
  }
};

export const closeDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    logger.info("MongoDB connection closed");
  }
};

mongoose.connection.on("connected", () => {
  logger.info("MongoDB connection established");
});

mongoose.connection.on("error", (error) => {
  logger.error("MongoDB connection error", {
    name: error?.name || "Error",
    code: error?.code || null,
    message: error?.message || "Unknown MongoDB error",
  });
});

mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB disconnected");
});

export default connectDatabase;
