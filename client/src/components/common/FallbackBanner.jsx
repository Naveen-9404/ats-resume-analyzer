import { AlertTriangle } from "lucide-react";

const isFallbackAnalysis = (analysis = {}) =>
  Boolean(
    analysis?.isFallback ||
      /AI analysis is temporarily unavailable/i.test(analysis?.summary || "")
  );

function FallbackBanner({ analysis }) {
  if (!isFallbackAnalysis(analysis)) {
    return null;
  }

  return (
    <aside
      role="status"
      className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-amber-950 shadow-sm"
    >
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
        <AlertTriangle size={18} />
      </span>
      <div className="text-sm leading-6">
        <p className="font-semibold text-amber-900">
          Fallback ATS analysis active
        </p>
        <p className="mt-0.5 text-amber-800">
          Live AI suggestions were temporarily unavailable, so local ATS keyword
          and structure scoring was used instead. Matched skills, missing skills,
          and breakdown scores reflect the local ATS engine.
        </p>
      </div>
    </aside>
  );
}

export default FallbackBanner;
