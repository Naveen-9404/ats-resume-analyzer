import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import env from "../config/env.js";
import logger from "../config/logger.js";
import User from "../models/User.js";

import ApiError from "../utils/ApiError.js";
import asyncHandler from "./asyncHandler.js";

const authMiddleware = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "Access denied. No token provided.");
  }

  const token = authHeader.split(" ")[1];

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, "Invalid or expired token.");
  }

  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      "Database service unavailable. Please try again later."
    );
  }

  let user;
  try {
    user = await User.findById(decoded.id);
  } catch (error) {
    if (error?.name === "CastError") {
      throw new ApiError(401, "Invalid or expired token.");
    }

    logger.error("Auth Middleware Database Error", {
      name: error?.name || "Error",
      code: error?.code || null,
      message: error?.message || "Database lookup failed",
    });

    throw new ApiError(
      503,
      "Database service unavailable. Please try again later."
    );
  }

  if (!user) {
    throw new ApiError(401, "User not found.");
  }

  req.user = {
    id: user._id,
    name: user.name,
    email: user.email,
  };

  next();
});

export default authMiddleware;
