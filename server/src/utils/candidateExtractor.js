const STOP_TOKENS = new Set([
  "resume",
  "cv",
  "curriculum",
  "vitae",
  "profile",
  "summary",
  "objective",
  "about",
  "contact",
  "experience",
  "education",
  "skills",
  "technical",
  "projects",
  "certifications",
  "achievements",
  "publications",
  "languages",
  "interests",
  "software",
  "developer",
  "engineer",
  "engineering",
  "programmer",
  "architect",
  "analyst",
  "scientist",
  "designer",
  "manager",
  "consultant",
  "intern",
  "trainee",
  "student",
  "graduate",
  "fresher",
  "full",
  "fullstack",
  "full-stack",
  "frontend",
  "front-end",
  "backend",
  "back-end",
  "web",
  "mobile",
  "cloud",
  "devops",
  "data",
  "ml",
  "ai",
  "senior",
  "junior",
  "associate",
  "lead",
  "staff",
  "principal",
  "email",
  "mail",
  "phone",
  "mobile",
  "tel",
  "address",
  "location",
  "linkedin",
  "github",
  "portfolio",
  "website",
  "btech",
  "mtech",
  "b.tech",
  "m.tech",
  "bsc",
  "msc",
  "bca",
  "mca",
  "be",
  "me",
  "bs",
  "ms",
  "phd",
]);

const cleanUrl = (url = "") => {
  const trimmed = url.trim().replace(/[.,;:)>\]"']+$/g, "").replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const toTitleCaseIfAllCaps = (name) => {
  const words = name.trim().split(/\s+/);
  const allUpper = words.every((w) => w === w.toUpperCase());
  if (!allUpper) return words.join(" ");
  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
};

const isNameToken = (token) => {
  if (!token) return false;
  const normalized = token.toLowerCase().replace(/[.,]/g, "");
  if (STOP_TOKENS.has(normalized)) return false;
  // Allow alphabetic names, hyphenated names, apostrophes, or single-letter middle initials (e.g., "A.")
  return /^[A-Za-z][A-Za-z'’-]*\.?$/.test(token);
};

const extractNameFromWords = (segment = "") => {
  const tokens = segment.trim().split(/\s+/).filter(Boolean);
  const picked = [];

  for (const token of tokens) {
    if (picked.length >= 4) break;
    if (!isNameToken(token)) {
      if (picked.length >= 2) break;
      return "";
    }
    // Avoid picking lowercase filler words as part of a name
    if (token === token.toLowerCase()) {
      if (picked.length >= 2) break;
      return "";
    }
    picked.push(token.replace(/,$/, ""));
  }

  if (picked.length < 2) {
    return "";
  }

  return toTitleCaseIfAllCaps(picked.join(" "));
};

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

const normalizeInputText = (text = "") =>
  typeof text === "string"
    ? text.replace(INVISIBLE_CHARS_RE, "").replace(/\u00A0/g, " ")
    : "";

export const extractEmail = (text = "") => {
  const normalized = normalizeInputText(text);
  if (!normalized) return "";

  const match = normalized.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  );

  return match
    ? match[0]
        .replace(/^\.+/, "")
        .replace(/[.,;:)>\]"']+$/g, "")
    : "";
};

export const extractPhone = (text = "") => {
  const matches = text.match(
    /(?:\+\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\(?\d{2,5}\)?[-.\s]?\d{5,10})/g
  );
  if (!matches) return "";

  for (const raw of matches) {
    const candidate = raw.trim();
    const digits = candidate.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) continue;
    // Skip year-range patterns like 2020-2024 or 01/2020-05/2024
    if (/^(?:19|20)\d{2}[-/\s]+(?:19|20)\d{2}$/.test(candidate)) continue;
    return candidate;
  }

  return "";
};

export const extractLinkedIn = (text = "") => {
  const match = text.match(
    /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/(?:in|pub)\/[a-zA-Z0-9._%-]+/i
  );
  return match ? cleanUrl(match[0]) : "";
};

export const extractGitHub = (text = "") => {
  const match = text.match(
    /(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?(?:\/[a-zA-Z0-9._-]+)?/i
  );
  return match ? cleanUrl(match[0]) : "";
};

export const extractPortfolio = (text = "") => {
  const urls = text.match(/(?:https?:\/\/|www\.)[^\s<>"')]+/gi) || [];

  for (const raw of urls) {
    const cleaned = cleanUrl(raw);
    if (!cleaned) continue;
    if (/linkedin\.com|github\.com|mailto:/i.test(cleaned)) continue;
    return cleaned;
  }

  return "";
};

export const extractName = (text = "") => {
  if (!text || typeof text !== "string") return "";

  const explicitMatch = text.match(
    /(?:^|[\n|•])\s*(?:Candidate\s*)?Name\s*[:\-]\s*([^\n|•,@]+?)(?=\s*(?:\n|\||•|,|\d{5,}|https?:|www\.|$))/i
  );
  if (explicitMatch?.[1]) {
    const extracted = extractNameFromWords(explicitMatch[1]);
    if (extracted) return extracted;
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 1) {
    for (const line of lines.slice(0, 6)) {
      if (/@|https?:|www\.|\d/i.test(line)) continue;
      const candidateSegment = line.split(/[|•–—,/]/)[0];
      const extracted = extractNameFromWords(candidateSegment);
      if (extracted) return extracted;
    }
  }

  // Fallback for flattened single-line PDF text from pdfjs-dist
  const prefixBeforeContact = text
    .split(/[|•–—/\n]|(?:https?:\/\/|www\.|[a-zA-Z0-9._%+-]+@|\+?\d{3,})/)[0]
    .trim();

  return extractNameFromWords(prefixBeforeContact);
};

export const extractCandidateDetails = (resumeText = "") => {
  const normalizedText = normalizeInputText(resumeText);
  if (!normalizedText.trim()) {
    return {
      name: "",
      email: "",
      phone: "",
      linkedin: "",
      github: "",
      portfolio: "",
      location: "",
    };
  }

  return {
    name: extractName(normalizedText),
    email: extractEmail(normalizedText),
    phone: extractPhone(normalizedText),
    linkedin: extractLinkedIn(normalizedText),
    github: extractGitHub(normalizedText),
    portfolio: extractPortfolio(normalizedText),
    location: "",
  };
};
