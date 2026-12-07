import OpenAI from "openai";

import env from "../config/env.js";
import logger from "../config/logger.js";

import resumePrompt from "../prompts/resumePrompt.js";

/* -------------------------------------------------------------------------- */
/*                             Gemini Client                                  */
/* -------------------------------------------------------------------------- */

const client = new OpenAI({
  apiKey: env.geminiApiKey || "missing-gemini-api-key",

  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",

  timeout: 45000,
});

/* -------------------------------------------------------------------------- */
/*                             Helper Functions                               */
/* -------------------------------------------------------------------------- */

const clamp = (value) =>
  Math.max(0, Math.min(100, Number(value) || 0));

const normalizeString = (value) =>
  typeof value === "string" ? value.trim() : "";

const normalizeArray = (value) =>
  Array.isArray(value) ? value : [];

const sanitizeErrorMessage = (message) =>
  typeof message === "string"
    ? message
        .replace(/(?:AIza|sk-)[a-zA-Z0-9_\-]+/g, "[REDACTED]")
        .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
        .replace(/Bearer\s+[a-zA-Z0-9._\-]+/gi, "Bearer [REDACTED]")
    : "Unknown error";

const classifyAIError = (error, status, sanitizedMessage) => {
  const code = error?.code || error?.error?.code || null;
  const name = error?.name || "Error";
  const combined = `${name} ${code || ""} ${sanitizedMessage}`.toLowerCase();

  if (
    !env.geminiApiKey ||
    sanitizedMessage === "GEMINI_API_KEY is not configured."
  ) {
    return {
      category: "MISSING_API_KEY",
      reason: "GEMINI_API_KEY is missing or empty.",
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    /api_key_invalid|permission_denied|unauthorized|invalid api key/.test(combined)
  ) {
    return {
      category: "UNAUTHORIZED",
      reason: `Gemini API rejected credentials (HTTP ${status || "401/403"}). Verify GEMINI_API_KEY.`,
    };
  }

  if (status === 404 || /model_not_found|not found/.test(combined)) {
    return {
      category: "MODEL_NOT_FOUND",
      reason: `Configured Gemini model "${env.geminiModel}" was not found (HTTP 404).`,
    };
  }

  if (
    status === 429 ||
    /rate_limit|resource_exhausted|quota|too many requests/.test(combined)
  ) {
    return {
      category: "RATE_LIMITED",
      reason: "Gemini API rate limit or quota exceeded (HTTP 429).",
    };
  }

  if (
    name === "APIConnectionTimeoutError" ||
    /etimedout|econnrefused|enotfound|econnreset|timed out|network/.test(
      combined
    )
  ) {
    return {
      category: "TIMEOUT_OR_NETWORK",
      reason: "Gemini API request timed out or encountered a network error.",
    };
  }

  if (
    name === "SyntaxError" ||
    sanitizedMessage === "Gemini returned an empty response."
  ) {
    return {
      category: "INVALID_RESPONSE",
      reason: "Gemini returned an empty or malformed JSON response.",
    };
  }

  return {
    category: "PROVIDER_ERROR",
    reason: sanitizedMessage,
  };
};

/* -------------------------------------------------------------------------- */
/*                         Normalize AI Response                              */
/* -------------------------------------------------------------------------- */

export function normalizeAIResponse(ai = {}) {
  const breakdown = ai.breakdown || {};

  const atsScore = clamp(ai.atsScore);

  const resumeQuality = clamp(
    breakdown.resumeQuality
  );

  const keywordMatch = clamp(
    breakdown.keywordMatch
  );

  const skillsMatch = clamp(
    breakdown.skillsMatch
  );

  const formatting = clamp(
    breakdown.formatting
  );

  // Calculate Career Readiness
  const careerReadiness = clamp(
    Math.round(
      atsScore * 0.45 +
        resumeQuality * 0.2 +
        skillsMatch * 0.2 +
        formatting * 0.15
    )
  );

  return {
    candidate: {
      name: normalizeString(ai.candidate?.name),
      email: normalizeString(ai.candidate?.email),
      phone: normalizeString(ai.candidate?.phone),
      linkedin: normalizeString(ai.candidate?.linkedin),
      github: normalizeString(ai.candidate?.github),
      portfolio: normalizeString(ai.candidate?.portfolio),
      location: normalizeString(ai.candidate?.location),
    },

    summary: normalizeString(ai.summary),

    atsScore,

    careerReadiness,

    breakdown: {
      resumeQuality,
      keywordMatch,
      skillsMatch,
      formatting,
    },

    matchedSkills: normalizeArray(
      ai.matchedSkills
    ),

    missingSkills: normalizeArray(
      ai.missingSkills
    ),

    strengths: normalizeArray(
      ai.strengths
    ),

    improvements: normalizeArray(
      ai.improvements
    ),

    recommendations: normalizeArray(
      ai.recommendations
    ),

    interviewQuestions: normalizeArray(
      ai.interviewQuestions
    ),

    recruiterVerdict: {
      rating:
        normalizeString(
          ai.recruiterVerdict?.rating
        ) || "Average Match",

      reason:
        normalizeString(
          ai.recruiterVerdict?.reason
        ) ||
        "No recruiter comments available.",
    },

    isFallback: false,
  };
}

/* -------------------------------------------------------------------------- */
/*                          AI Resume Intelligence                            */
/* -------------------------------------------------------------------------- */

export const getAISuggestions = async (
  resumeText,
  jobDescription
) => {
  try {
    if (!env.geminiApiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }

    const completion =
      await client.chat.completions.create({
        model: env.geminiModel,

        temperature: 0,

        response_format: {
          type: "json_object",
        },

        messages: [
          {
            role: "system",
            content: resumePrompt,
          },
          {
            role: "user",
            content: `
JOB DESCRIPTION
========================

${jobDescription}

========================

RESUME
========================

${resumeText}
`,
          },
        ],
      });

    const content =
      completion.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error(
        "Gemini returned an empty response."
      );
    }

    const cleanContent = content
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    const parsed = JSON.parse(cleanContent);

    return normalizeAIResponse(parsed);
  } catch (error) {
    const status = error?.status || error?.statusCode || null;
    const message = sanitizeErrorMessage(error?.message);
    const { category, reason } = classifyAIError(error, status, message);

    const errorDetails = {
      category,
      name: error?.name || "Error",
      status,
      code: error?.code || error?.error?.code || null,
      type: error?.type || error?.error?.type || null,
      reason,
      message,
    };

    logger.error(
      `VectorCV AI Provider Error [${category}] (status: ${status ?? "N/A"}): ${reason}`,
      errorDetails
    );

    /* ---------------------------------------------------------------------- */
    /*                           Safe Fallback                                */
    /* ---------------------------------------------------------------------- */

    return {
      candidate: {
        name: "",
        email: "",
        phone: "",
        linkedin: "",
        github: "",
        portfolio: "",
        location: "",
      },

      summary:
        "AI analysis is temporarily unavailable. VectorCV generated a fallback analysis using the ATS engine.",

      atsScore: null,

      careerReadiness: null,

      breakdown: null,

      matchedSkills: null,

      missingSkills: null,

      strengths: [
        "Resume uploaded successfully.",
        "Resume formatting is acceptable.",
        "ATS parsing completed.",
      ],

      improvements: [
        "Retry AI analysis later.",
        "Add measurable achievements.",
        "Improve project descriptions.",
        "Include more job-specific keywords.",
      ],

      recommendations: [
        "Tailor the resume for each application.",
        "Add quantified project outcomes.",
        "Include technologies from the job description.",
        "Improve technical project descriptions.",
      ],

      interviewQuestions: [
        "Describe your strongest technical project.",
        "Explain your technology stack.",
        "Tell me about a challenging bug you solved.",
        "How would you improve this resume?",
        "Why are you interested in this position?",
      ],

      recruiterVerdict: {
        rating: "Average Match",

        reason:
          "AI service was unavailable. This assessment is based on the ATS scoring engine.",
      },

      isFallback: true,
      error: errorDetails.message,
    };
  }
};
