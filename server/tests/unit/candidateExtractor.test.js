import { describe, it, expect } from "vitest";
import {
  extractCandidateDetails,
  extractEmail,
} from "../../src/utils/candidateExtractor.js";

describe("Deterministic Candidate Extractor", () => {
  it("should extract all candidate fields from flattened single-line PDF resume text", () => {
    const flattenedText =
      "Derangula Naveen Kumar Full Stack Developer +91 9876543210 naveen.dev@gmail.com linkedin.com/in/naveen-kumar github.com/Naveen-9404 https://naveen.vercel.app Experience Built MERN apps 2022 - 2025 Education B.Tech Computer Science";

    const candidate = extractCandidateDetails(flattenedText);

    expect(candidate.name).toBe("Derangula Naveen Kumar");
    expect(candidate.email).toBe("naveen.dev@gmail.com");
    expect(candidate.phone).toBe("+91 9876543210");
    expect(candidate.linkedin).toBe("https://linkedin.com/in/naveen-kumar");
    expect(candidate.github).toBe("https://github.com/Naveen-9404");
    expect(candidate.portfolio).toBe("https://naveen.vercel.app");
    expect(candidate.location).toBe("");
  });

  it("should extract candidate fields from multi-line resume text and normalize ALL-CAPS names", () => {
    const multiLineText = `
      JANE A. DOE
      Senior Backend Engineer
      jane.doe@example.org | +1 (555) 234-5678
      https://www.linkedin.com/in/janedoe/
      https://github.com/janedoe
      https://janedoe.dev
      EXPERIENCE
      Backend Lead 2020 - 2024
    `;

    const candidate = extractCandidateDetails(multiLineText);

    expect(candidate.name).toBe("Jane A. Doe");
    expect(candidate.email).toBe("jane.doe@example.org");
    expect(candidate.phone).toBe("+1 (555) 234-5678");
    expect(candidate.linkedin).toBe("https://www.linkedin.com/in/janedoe");
    expect(candidate.github).toBe("https://github.com/janedoe");
    expect(candidate.portfolio).toBe("https://janedoe.dev");
  });

  it("should not mistake year ranges for phone numbers and should handle empty text safely", () => {
    const resumeWithYearsOnly =
      "Software Engineer Experience 2020 - 2024 Skills React Node";

    const result = extractCandidateDetails(resumeWithYearsOnly);
    expect(result.phone).toBe("");
    expect(result.email).toBe("");

    expect(extractCandidateDetails("")).toEqual({
      name: "",
      email: "",
      phone: "",
      linkedin: "",
      github: "",
      portfolio: "",
      location: "",
    });
  });

  it("should preserve the full email including its first character across invisible PDF chars and prefixes", () => {
    expect(extractEmail("Email: d\u200Bnaveen@gmail.com")).toBe(
      "dnaveen@gmail.com"
    );
    expect(extractEmail("mailto:\uFEFFa.dev@example.com,")).toBe(
      "a.dev@example.com"
    );
    expect(extractEmail("...naveen\u00ADkumar@gmail.com")).toBe(
      "naveenkumar@gmail.com"
    );
  });
});
