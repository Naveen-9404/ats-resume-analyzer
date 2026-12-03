import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import app from "../../src/app.js";
import env from "../../src/config/env.js";
import User from "../../src/models/User.js";

describe("Health Check & Auth Middleware Resilience", () => {
  it("GET /api/v1/health should include mongoose connection readyState", async () => {
    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBeDefined();
    expect(typeof res.body.database.readyState).toBe("number");
    expect(res.body.database.readyState).toBe(mongoose.connection.readyState);
    expect(res.body.database.status).toBe("connected");
  });

  it("should return 401 when JWT token is invalid", async () => {
    const res = await request(app)
      .get("/api/v1/resume/history")
      .set("X-Forwarded-For", "1.1.4.1")
      .set("Authorization", "Bearer invalid.jwt.token");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Invalid or expired token.");
  });

  it("should return 503 instead of 401 when database user lookup fails", async () => {
    const validToken = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), email: "dbtest@example.com" },
      env.jwtSecret,
      { expiresIn: "1h" }
    );

    const findSpy = vi
      .spyOn(User, "findById")
      .mockRejectedValueOnce(new Error("MongoNetworkError: connection closed"));

    const res = await request(app)
      .get("/api/v1/resume/history")
      .set("X-Forwarded-For", "1.1.4.2")
      .set("Authorization", `Bearer ${validToken}`);

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain("Database service unavailable");

    findSpy.mockRestore();
  });
});
