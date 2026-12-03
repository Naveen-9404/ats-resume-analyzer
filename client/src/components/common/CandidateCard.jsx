import {
  User,
  Mail,
  Phone,
  MapPin,
  BriefcaseBusiness,
  Code2,
  Globe,
  ExternalLink,
} from "lucide-react";

const cleanText = (value) =>
  typeof value === "string" ? value.trim() : "";

const toSafeExternalUrl = (rawUrl = "") => {
  const trimmed = cleanText(rawUrl);
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return "";
  }

  return `https://${trimmed}`;
};

function CandidateCard({ candidate = {}, className = "" }) {
  const name = cleanText(candidate?.name);
  const email = cleanText(candidate?.email);
  const phone = cleanText(candidate?.phone);
  const location = cleanText(candidate?.location);
  const linkedin = toSafeExternalUrl(candidate?.linkedin);
  const github = toSafeExternalUrl(candidate?.github);
  const portfolio = toSafeExternalUrl(candidate?.portfolio);

  const hasCandidateInfo = Boolean(
    name || email || phone || location || linkedin || github || portfolio
  );

  if (!hasCandidateInfo) {
    return null;
  }

  const links = [
    { label: "LinkedIn", href: linkedin, icon: BriefcaseBusiness },
    { label: "GitHub", href: github, icon: Code2 },
    { label: "Portfolio", href: portfolio, icon: Globe },
  ].filter((item) => Boolean(item.href));

  return (
    <section
      className={`rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-xl shadow-slate-900/5 ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
          <User size={19} />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
            Extracted Profile
          </p>
          <h3 className="text-lg font-bold text-slate-900">
            {name || "Candidate Details"}
          </h3>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
        {email && (
          <span className="inline-flex items-center gap-1.5">
            <Mail size={15} className="text-slate-400" />
            {email}
          </span>
        )}
        {phone && (
          <span className="inline-flex items-center gap-1.5">
            <Phone size={15} className="text-slate-400" />
            {phone}
          </span>
        )}
        {location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={15} className="text-slate-400" />
            {location}
          </span>
        )}
      </div>

      {links.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {links.map((item) => {
            const LinkIcon = item.icon;
            return (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                <LinkIcon size={14} />
                {item.label}
                <ExternalLink size={12} />
              </a>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default CandidateCard;
