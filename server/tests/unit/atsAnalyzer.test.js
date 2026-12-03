import { describe, it, expect } from "vitest";
import { extractKeywords } from "../../src/utils/keywordExtractor.js";
import { calculateATSScore } from "../../src/utils/atsScore.js";

describe("Keyword Extractor & Production ATS Scoring Engine", () => {
  it("should extract unique skills case-insensitively respecting word boundaries", () => {
    const text = "REACT NODE mOnGoDb react node developer with JavaScript";
    const keywords = extractKeywords(text);

    expect(keywords).toEqual(["javascript", "mongodb", "node", "react"]);
  });

  it("should match keywords and calculate weighted score", () => {
    const jdKeywords = extractKeywords("Looking for React, Node, and Python.");
    const resumeText = "React and Node engineer.";
    const resumeKeywords = extractKeywords(resumeText);

    const result = calculateATSScore(jdKeywords, resumeKeywords, resumeText);

    expect(result.breakdown.matched).toEqual(["node", "react"]);
    expect(result.breakdown.missing).toEqual(["python"]);
    // 2/3 * 70 = 46.67 -> 47
    expect(result.breakdown.keywordMatch).toBe(47);
    expect(result.score).toBe(47);
  });

  it("should handle empty resume text without crashing", () => {
    const jdKeywords = extractKeywords("React and Node");
    const result = calculateATSScore(jdKeywords, extractKeywords(""), "");

    expect(result.breakdown.matched).toHaveLength(0);
    expect(result.breakdown.missing).toEqual(["node", "react"]);
    expect(result.score).toBe(0);
  });

  it("should handle duplicate keywords in inputs without inflating score", () => {
    const jdKeywords = ["react", "react", "node"];
    const resumeKeywords = ["react", "react"];

    const result = calculateATSScore(jdKeywords, resumeKeywords, "");

    expect(result.breakdown.matched).toEqual(["react"]);
    expect(result.breakdown.missing).toEqual(["node"]);
    // 1/2 unique JD keywords * 70 = 35
    expect(result.score).toBe(35);
  });

  it("should never exceed 100 or fall below 0", () => {
    const jdKeywords = ["react", "node"];
    const resumeKeywords = ["react", "node"];
    const longResumeText =
      "Experience Education Project Skill " + "a".repeat(2500);

    const result = calculateATSScore(
      jdKeywords,
      resumeKeywords,
      longResumeText
    );

    expect(result.breakdown.keywordMatch).toBe(70);
    expect(result.breakdown.resumeQuality).toBe(20);
    expect(result.breakdown.completeness).toBe(10);
    expect(result.score).toBe(100);
    expect(result.breakdown.missing).toHaveLength(0);
  });

  it("should explicitly return empty matched and missing arrays when job description has zero keywords", () => {
    const result = calculateATSScore([], ["react", "node"], "Experienced developer");

    expect(result.score).toBe(0);
    expect(result.breakdown).toBeDefined();
    expect(result.breakdown.keywordMatch).toBe(0);
    expect(result.breakdown.resumeQuality).toBe(0);
    expect(result.breakdown.completeness).toBe(0);
    expect(result.breakdown.matched).toEqual([]);
    expect(result.breakdown.missing).toEqual([]);
  });

  it("should calculate matched and missing keywords when job description keywords are present", () => {
    const jdKeywords = ["react", "node", "typescript"];
    const resumeKeywords = ["react", "node"];
    const resumeText =
      "Experienced developer with React and Node skills and education in computer science.";

    const result = calculateATSScore(jdKeywords, resumeKeywords, resumeText);

    expect(result.breakdown.matched).toEqual(["react", "node"]);
    expect(result.breakdown.missing).toEqual(["typescript"]);
    expect(result.score).toBeGreaterThan(0);
  });
});
