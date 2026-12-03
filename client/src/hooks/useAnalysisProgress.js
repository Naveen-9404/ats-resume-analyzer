import { useEffect, useState } from "react";

const TOTAL_STEPS = 8;

export default function useAnalysisProgress(
  loading
) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!loading) {
      const resetTimer = setTimeout(() => {
        setStep(0);
      }, 0);

      return () =>
        clearTimeout(resetTimer);
    }

    let nextStep = 0;

    const interval = setInterval(() => {
      nextStep++;

      if (nextStep <= TOTAL_STEPS) {
        setStep(nextStep);
      }

      if (nextStep >= TOTAL_STEPS) {
        clearInterval(interval);
      }
    }, 700);

    return () =>
      clearInterval(interval);
  }, [loading]);

  const currentStep = loading ? step : 0;
  const progress = Math.round(
    (currentStep / TOTAL_STEPS) * 100
  );

  return {
    currentStep,
    progress,
  };
}
