import { MessageSquareQuote } from "lucide-react";

function InterviewQuestionsCard({
  questions = [],
  hideWhenEmpty = false,
  className = "",
}) {
  const items = Array.isArray(questions)
    ? questions
        .map((q) => (typeof q === "string" ? q.trim() : ""))
        .filter(Boolean)
    : [];

  if (items.length === 0 && hideWhenEmpty) {
    return null;
  }

  return (
    <section
      className={`rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-xl shadow-slate-900/5 ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-700">
          <MessageSquareQuote size={19} />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
            Interview Prep
          </p>
          <h3 className="text-lg font-bold text-slate-900">
            Suggested Interview Questions
          </h3>
        </div>
      </div>

      {items.length > 0 ? (
        <ol className="mt-5 space-y-3">
          {items.map((question, index) => (
            <li
              key={`${question}-${index}`}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-sm leading-6 text-slate-700"
            >
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                {index + 1}
              </span>
              <span>{question}</span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
          Select a saved analysis or analyze a resume to view tailored interview
          questions.
        </div>
      )}
    </section>
  );
}

export default InterviewQuestionsCard;
