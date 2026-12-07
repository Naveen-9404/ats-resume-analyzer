import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
} from "vitest";

const { mockCreate, mockOpenAIConfig } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockOpenAIConfig: [],
}));

vi.mock("openai", () => ({
  default: class MockOpenAI {
    constructor(config) {
      mockOpenAIConfig.push(config);
      this.chat = {
        completions: {
          create: mockCreate,
        },
      };
    }
  },
}));

const originalGeminiKey = process.env.GEMINI_API_KEY;
const originalGeminiModel = process.env.GEMINI_MODEL;

let logger;
let normalizeAIResponse;
let getAISuggestions;

const loadAnalyzerWithEnv = async ({ apiKey, model } = {}) => {
  // Assign "" rather than deleting so dotenv.config() does not re-inject values from .env
  process.env.GEMINI_API_KEY = apiKey !== undefined ? apiKey : "";
  process.env.GEMINI_MODEL = model !== undefined ? model : "";

  vi.resetModules();
  const loggerModule = await import("../../src/config/logger.js");
  logger = loggerModule.default;
  const aiModule = await import("../../src/utils/aiAnalyzer.js");
  normalizeAIResponse = aiModule.normalizeAIResponse;
  getAISuggestions = aiModule.getAISuggestions;
};

beforeAll(async () => {
  await loadAnalyzerWithEnv({ apiKey: "test-gemini-key" });
});

afterAll(() => {
  if (originalGeminiKey !== undefined) {
    process.env.GEMINI_API_KEY = originalGeminiKey;
  } else {
    delete process.env.GEMINI_API_KEY;
  }

  if (originalGeminiModel !== undefined) {
    process.env.GEMINI_MODEL = originalGeminiModel;
  } else {
    delete process.env.GEMINI_MODEL;
  }
});

describe("AI Response Normalization", () => {
  it("should normalize a valid AI response", () => {
    const rawResponse = {
      candidate: { name: "John Doe" },
      summary: "Great candidate",
      atsScore: 85,
    };

    const result = normalizeAIResponse(rawResponse);

    expect(result.candidate.name).toBe("John Doe");
    expect(result.summary).toBe("Great candidate");
    expect(result.atsScore).toBe(85);
    expect(result.isFallback).toBe(false);
  });

  it("should handle missing optional fields and malformed values", () => {
    const rawResponse = {
      atsScore: "150", // Out of bounds
      breakdown: { resumeQuality: -10 }, // Out of bounds
    };

    const result = normalizeAIResponse(rawResponse);

    expect(result.candidate.name).toBe(""); // normalized to string
    expect(result.atsScore).toBe(100); // Clamped
    expect(result.breakdown.resumeQuality).toBe(0); // Clamped
    expect(result.matchedSkills).toEqual([]); // Normalized to empty array
    expect(result.isFallback).toBe(false);
  });

  it("should normalize nested recruiter verdict", () => {
    const rawResponse = {
      recruiterVerdict: {
        rating: "Strong Hire",
        reason: null,
      },
    };

    const result = normalizeAIResponse(rawResponse);

    expect(result.recruiterVerdict.rating).toBe("Strong Hire");
    expect(result.recruiterVerdict.reason).toBe("No recruiter comments available.");
    expect(result.isFallback).toBe(false);
  });
});

describe("getAISuggestions (Mocked Gemini Client)", () => {
  let loggerErrorSpy;

  beforeEach(() => {
    mockCreate.mockReset();
    loggerErrorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
  });

  it("should parse and normalize valid JSON suggestions using default gemini-2.5-flash model", async () => {
    const payload = {
      candidate: { name: "Alex Rivera", email: "alex@example.com" },
      summary: "Strong full-stack match.",
      atsScore: 88,
      breakdown: {
        resumeQuality: 85,
        keywordMatch: 90,
        skillsMatch: 86,
        formatting: 92,
      },
      matchedSkills: ["react", "node"],
      missingSkills: ["docker"],
      strengths: ["Built scalable APIs"],
      improvements: ["Add containerization metrics"],
      recommendations: ["Highlight cloud deployments"],
      interviewQuestions: ["Explain event loop phases."],
      recruiterVerdict: {
        rating: "Good Match",
        reason: "Meets core backend and frontend requirements.",
      },
    };

    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``,
          },
        },
      ],
    });

    const result = await getAISuggestions("Resume text", "Job description text");

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-2.5-flash",
        response_format: { type: "json_object" },
      })
    );
    expect(result.isFallback).toBe(false);
    expect(result.atsScore).toBe(88);
    expect(result.candidate.name).toBe("Alex Rivera");
    expect(result.matchedSkills).toEqual(["react", "node"]);
    expect(result.missingSkills).toEqual(["docker"]);
    expect(result.recommendations).toEqual(["Highlight cloud deployments"]);
    expect(loggerErrorSpy).not.toHaveBeenCalled();
  });

  it("should respect an explicit optional GEMINI_MODEL override", async () => {
    await loadAnalyzerWithEnv({
      apiKey: "test-gemini-key",
      model: "gemini-2.5-pro",
    });

    const customLoggerSpy = vi
      .spyOn(logger, "error")
      .mockImplementation(() => {});

    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ atsScore: 77 }) } }],
    });

    const result = await getAISuggestions("Resume text", "Job description text");

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ model: "gemini-2.5-pro" })
    );
    expect(result.isFallback).toBe(false);
    expect(result.atsScore).toBe(77);

    customLoggerSpy.mockRestore();
    await loadAnalyzerWithEnv({ apiKey: "test-gemini-key" });
  });

  it("should fall back transparently when Gemini returns malformed JSON", async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: "{not-valid-json" } }],
    });

    const result = await getAISuggestions("Resume text", "Job description text");

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(result.isFallback).toBe(true);
    expect(result.atsScore).toBeNull();
    expect(result.careerReadiness).toBeNull();
    expect(result.breakdown).toBeNull();
    expect(result.matchedSkills).toBeNull();
    expect(result.missingSkills).toBeNull();
    expect(result.summary).toContain("AI analysis is temporarily unavailable");
    expect(loggerErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining("[INVALID_RESPONSE]"),
      expect.objectContaining({
        category: "INVALID_RESPONSE",
        name: "SyntaxError",
      })
    );
  });

  it("should fall back transparently when Gemini returns empty content", async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: "" } }],
    });

    const result = await getAISuggestions("Resume text", "Job description text");

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(result.isFallback).toBe(true);
    expect(result.atsScore).toBeNull();
    expect(result.breakdown).toBeNull();
    expect(loggerErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining("[INVALID_RESPONSE]"),
      expect.objectContaining({
        category: "INVALID_RESPONSE",
        message: "Gemini returned an empty response.",
      })
    );
  });

  it.each([
    {
      label: "401 Unauthorized (redacting secret keys)",
      err: Object.assign(
        new Error(
          "Invalid API key AIzaSySecretExample12345 at ?key=AIzaSyAnotherKey with Bearer tok_secret_123"
        ),
        {
          name: "AuthenticationError",
          status: 401,
          type: "invalid_request_error",
        }
      ),
      expectedStatus: 401,
      expectedCategory: "UNAUTHORIZED",
    },
    {
      label: "403 Forbidden",
      err: Object.assign(new Error("API key permission denied"), {
        name: "PermissionDeniedError",
        status: 403,
      }),
      expectedStatus: 403,
      expectedCategory: "UNAUTHORIZED",
    },
    {
      label: "404 Model Not Found",
      err: Object.assign(new Error("Model not found"), {
        name: "NotFoundError",
        status: 404,
        code: "model_not_found",
      }),
      expectedStatus: 404,
      expectedCategory: "MODEL_NOT_FOUND",
    },
    {
      label: "429 Rate Limit",
      err: Object.assign(new Error("Rate limit exceeded"), {
        name: "RateLimitError",
        status: 429,
        code: "rate_limit_exceeded",
      }),
      expectedStatus: 429,
      expectedCategory: "RATE_LIMITED",
    },
  ])("should return transparent fallback and log sanitized details on $label", async ({ err, expectedStatus, expectedCategory }) => {
    mockCreate.mockRejectedValueOnce(err);

    const result = await getAISuggestions("Resume text", "Job description text");

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(result.isFallback).toBe(true);
    expect(result.atsScore).toBeNull();
    expect(result.careerReadiness).toBeNull();
    expect(result.breakdown).toBeNull();
    expect(result.matchedSkills).toBeNull();
    expect(result.missingSkills).toBeNull();
    expect(result.recruiterVerdict.reason).toContain("AI service was unavailable");

    const [loggedHeadline, loggedDetails] = loggerErrorSpy.mock.calls[0];
    expect(loggedHeadline).toContain(`[${expectedCategory}]`);
    expect(loggedHeadline).toContain(`status: ${expectedStatus}`);
    expect(loggedDetails.category).toBe(expectedCategory);
    expect(loggedDetails.status).toBe(expectedStatus);
    expect(loggedDetails.message).not.toContain("AIzaSySecretExample12345");
    expect(loggedDetails.message).not.toContain("AIzaSyAnotherKey");
    expect(loggedDetails.message).not.toContain("tok_secret_123");
  });

  it("should return transparent fallback on timeout and network errors", async () => {
    const timeoutErr = Object.assign(new Error("Request timed out."), {
      name: "APIConnectionTimeoutError",
      code: "ETIMEDOUT",
    });

    mockCreate.mockRejectedValueOnce(timeoutErr);

    const result = await getAISuggestions("Resume text", "Job description text");

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(result.isFallback).toBe(true);
    expect(result.atsScore).toBeNull();
    expect(result.breakdown).toBeNull();
    expect(loggerErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining("[TIMEOUT_OR_NETWORK]"),
      expect.objectContaining({
        category: "TIMEOUT_OR_NETWORK",
        name: "APIConnectionTimeoutError",
        code: "ETIMEDOUT",
      })
    );
  });

  it("should fall back transparently without calling Gemini when GEMINI_API_KEY is missing", async () => {
    await loadAnalyzerWithEnv({ apiKey: undefined });

    const missingKeyLoggerSpy = vi
      .spyOn(logger, "error")
      .mockImplementation(() => {});

    const result = await getAISuggestions("Resume text", "Job description text");

    expect(mockCreate).not.toHaveBeenCalled();
    expect(result.isFallback).toBe(true);
    expect(result.atsScore).toBeNull();
    expect(result.breakdown).toBeNull();
    expect(missingKeyLoggerSpy).toHaveBeenCalledWith(
      expect.stringContaining("[MISSING_API_KEY]"),
      expect.objectContaining({
        category: "MISSING_API_KEY",
        message: "GEMINI_API_KEY is not configured.",
      })
    );

    missingKeyLoggerSpy.mockRestore();
    await loadAnalyzerWithEnv({ apiKey: "test-gemini-key" });
  });

  it("should trim whitespace/quotes from GEMINI_API_KEY and normalize models/ prefix in GEMINI_MODEL", async () => {
    mockOpenAIConfig.length = 0;
    await loadAnalyzerWithEnv({
      apiKey: '  "trimmed-gemini-key"  ',
      model: '  "models/gemini-2.5-flash"  ',
    });

    expect(mockOpenAIConfig[0]).toEqual(
      expect.objectContaining({
        apiKey: "trimmed-gemini-key",
        baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      })
    );

    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ atsScore: 81 }) } }],
    });

    const result = await getAISuggestions("Resume text", "Job description text");

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ model: "gemini-2.5-flash" })
    );
    expect(result.isFallback).toBe(false);
    expect(result.atsScore).toBe(81);

    await loadAnalyzerWithEnv({ apiKey: "test-gemini-key" });
  });
});
