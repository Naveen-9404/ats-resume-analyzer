import multer from "multer";
import env from "../config/env.js";

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === "LIMIT_FILE_SIZE") {
      message = "Resume file size exceeds the 5 MB limit.";
    } else {
      message = err.message || "Invalid file upload.";
    }
  }

  res.status(statusCode).json({
    success: false,
    message,

    ...(env.nodeEnv === "development" && {
      stack: err.stack,
    }),
  });
};

export default errorHandler;
