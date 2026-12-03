import { useState } from "react";

const initialAnalysis = {
  atsScore: null,
  breakdown: {},
  matched: [],
  missing: [],
  candidate: {},
  interviewQuestions: [],
  isFallback: false,
  aiSuggestions: "",
  preview: "",
};

export const useATS = () => {
  const [analysis, setAnalysis] = useState(initialAnalysis);
  return { analysis, setAnalysis, hasAnalysis: analysis.atsScore !== null };
};
