import http from "http";

import env from "./config/env.js";
import app from "./app.js";
import connectDatabase, { closeDatabase } from "./config/database.js";
import logger from "./config/logger.js";

const startServer = async () => {
  try {
    // Connect Database before accepting HTTP traffic
    await connectDatabase();

    // Create HTTP Server
    const server = http.createServer(app);

    server.listen(env.port, () => {
      logger.success(
        `🚀 Server running on http://localhost:${env.port}`
      );

      logger.info(
        `Environment: ${env.nodeEnv}`
      );
    });

    // Graceful Shutdown (HTTP server + Mongoose)
    let isShuttingDown = false;

    const shutdown = async (signal) => {
      if (isShuttingDown) {
        return;
      }
      isShuttingDown = true;

      logger.warn(
        `${signal} received. Shutting down server...`
      );

      try {
        await new Promise((resolve, reject) => {
          server.close((err) => {
            if (err) return reject(err);
            logger.success("HTTP server closed successfully.");
            resolve();
          });
        });

        await closeDatabase();
        process.exit(0);
      } catch (error) {
        logger.error("Error during graceful shutdown", error);
        process.exit(1);
      }
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    logger.error(
      "Failed to start server",
      error
    );

    process.exit(1);
  }
};

startServer();
