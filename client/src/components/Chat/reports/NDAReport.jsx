import { ShieldCheck, AlertTriangle, FileText, BookOpen, Gavel, Clock, MapPin, ClipboardCheck, Link } from "lucide-react";

/**
 * Props:
 *  data = {...}
 */
export default function NdaReport({ data }) {
  const d = data || {};

  const Chip = ({ text, tone = "default" }) => {
    const toneMap = {
      default: "bg-gray-100 text-gray-800",
      ok: "bg-emerald-100 text-emerald-800",
      warn: "bg-amber-100 text-amber-800",
      danger: "bg-rose-100 text-rose-800",
      info: "bg-indigo-100 text-indigo-800",
    };
    // Truncate *visually* but keep the full value in the title tooltip
    return (
      <span
        title={String(text ?? "")}
        className={`max-w-full md:max-w-[18rem] truncate px-2.5 py-1 rounded-full text-xs font-medium ${toneMap[tone]}`}
      >
        {text}
      </span>
    );
  };

  // Key/Value line that gracefully wraps/truncates
  const KV = ({ k, v }) => (
    <div className="grid grid-cols-3 gap-3 items-start">
      <span className="text-gray-500 col-span-1 break-words">{k}</span>
      <span className="font-medium text-gray-900 col-span-2 min-w-0 break-words">
        {isBlank(v) ? "—" : String(v)}
      </span>
    </div>
  );

  // Pill that handles long content without blowing up the card
  const Pill = ({ label, value }) => (
    <div className="rounded-xl border border-gray-200 p-3 bg-white min-w-0">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm font-semibold min-w-0 break-words">
        {isBlank(value) ? "—" : String(value)}
      </div>
    </div>
  );

  const severityTone = (s) => (s === "high" ? "danger" : s === "medium" ? "warn" : "info");
  const arr = (x) => (Array.isArray(x) ? x : []);
  const isBlank = (x) => x === undefined || x === null || (typeof x === "string" && x.trim() === "");

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-gray-200 bg-gradient-to-br from-indigo-50 to-white p-4">
        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck className="h-5 w-5 text-indigo-600" />
          <h4 className="font-semibold text-gray-900">NDA Report</h4>
          <Chip text={`v${d.schemaVersion || "1.0.0"}`} tone="info" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip text={d.docInfo?.docTitle || "Untitled NDA"} />
          {d.docInfo?.effectiveDate && <Chip text={`Effective: ${d.docInfo.effectiveDate}`} tone="ok" />}
          {d.governingLawAndVenue?.law && <Chip text={`Law: ${d.governingLawAndVenue.law}`} />}
        </div>
      </div>

      {/* Parties + Dates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="h-4 w-4 text-gray-600" />
            <h5 className="font-semibold">Parties</h5>
          </div>
          <div className="space-y-2">
            {arr(d.parties).length ? (
              arr(d.parties).map((p, i) => (
                <KV key={i} k={p?.name || `Party ${i + 1}`} v={p?.role || "Unknown"} />
              ))
            ) : (
              <div className="text-sm text-gray-500">No parties extracted.</div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="h-4 w-4 text-gray-600" />
            <h5 className="font-semibold">Key Dates</h5>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <Pill label="Term Type" value={d.keyDates?.termType} />
            <Pill label="Term (months)" value={d.keyDates?.term?.months} />
            <Pill
              label="Survival (months)"
              value={d.keyDates?.survivalAfterTerminationMonths}
            />
          </div>
        </section>
      </div>

      {/* Scope & Obligations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="h-4 w-4 text-gray-600" />
            <h5 className="font-semibold">Scope</h5>
          </div>
          <dl className="space-y-2">
            <KV k="Definition" v={d.scope?.confidentialDefinition || "unspecified"} />
            <KV k="Permitted Use" v={d.scope?.permittedUse || "unspecified"} />
            <KV k="Permitted Disclosures" v={d.scope?.permittedDisclosures || "unspecified"} />
            <div>
              <div className="text-gray-500 mb-1">Exclusions</div>
              <div className="flex flex-wrap gap-2">
                {arr(d.scope?.exclusions).length ? (
                  arr(d.scope.exclusions).map((e, i) => <Chip key={i} text={e} />)
                ) : (
                  <Chip text="none listed" />
                )}
              </div>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-2 mb-3">
            <ClipboardCheck className="h-4 w-4 text-gray-600" />
            <h5 className="font-semibold">Obligations</h5>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Pill label="Standard of Care" value={d.obligations?.standardOfCare} />
            <Pill label="Return/Destroy" value={d.obligations?.returnOrDestroy} />
            <Pill
              label="Compelled Disclosure Notice"
              value={d.obligations?.noticeForCompelledDisclosure ? "Yes" : "No"}
            />
            <Pill
              label="Residuals"
              value={d.ipAndOwnership?.residualsClause ? "Allowed" : "Not Allowed"}
            />
          </div>
        </section>
      </div>

      {/* Restrictions & Liability */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-2 mb-3">
            <Link className="h-4 w-4 text-gray-600" />
            <h5 className="font-semibold">Restrictions</h5>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Pill
              label="Non-Solicit"
              value={
                d.restrictions?.nonSolicit?.exists
                  ? `${d.restrictions.nonSolicit.months || "—"} mo`
                  : "No"
              }
            />
            <Pill
              label="Non-Compete"
              value={
                d.restrictions?.nonCompete?.exists
                  ? `${d.restrictions.nonCompete.months || "—"} mo`
                  : "No"
              }
            />
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-2 mb-3">
            <Gavel className="h-4 w-4 text-gray-600" />
            <h5 className="font-semibold">Liability & Remedies</h5>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Pill label="Limitation of Liability" value={d.liabilityAndRemedies?.limitationOfLiability} />
            <Pill label="Injunctive Relief" value={d.liabilityAndRemedies?.injunctiveRelief ? "Yes" : "No"} />
          </div>
        </section>
      </div>

      {/* Law & Ops */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-2 mb-3">
            <MapPin className="h-4 w-4 text-gray-600" />
            <h5 className="font-semibold">Governing Law & Venue</h5>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Pill label="Law" value={d.governingLawAndVenue?.law} />
            <Pill label="Venue" value={d.governingLawAndVenue?.venue} />
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="h-4 w-4 text-gray-600" />
            <h5 className="font-semibold">Operational</h5>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Pill label="Assignment" value={d.operational?.assignment} />
            <Pill label="Notices" value={d.operational?.notices} />
            <Pill label="e-Sign/Counterparts" value={d.operational?.counterpartsElectronic ? "Yes" : "No"} />
          </div>
        </section>
      </div>

      {/* Red Flags */}
      <section className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <h5 className="font-semibold">Red Flags</h5>
        </div>
        {arr(d.redFlags).length ? (
          <ul className="space-y-2">
            {d.redFlags.map((rf, i) => (
              <li
                key={i}
                className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 rounded-lg border border-gray-200 p-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <Chip text={rf.severity || "low"} tone={severityTone(rf.severity)} />
                    <span className="font-medium text-gray-900 break-words">
                      {rf.issue || "Issue"}
                    </span>
                  </div>
                  {rf.snippet ? (
                    <p className="text-sm text-gray-600 line-clamp-3 break-words">“{rf.snippet}”</p>
                  ) : null}
                </div>
                <div className="text-right text-xs text-gray-500">{typeof rf.page === "number" ? <>Page {rf.page}</> : "Page —"}</div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-sm text-gray-500">No red flags identified.</div>
        )}
      </section>

      {/* Summary & Recommendations */}
      <section className="rounded-xl border border-gray-200 bg-white p-4">
        <h5 className="font-semibold mb-2">Summary</h5>
        <p className="text-sm text-gray-800 whitespace-pre-line break-words">
          {isBlank(d.summary) ? "—" : d.summary}
        </p>

        {Array.isArray(d.recommendations) && d.recommendations.length > 0 && (
          <>
            <h6 className="font-semibold mt-4 mb-2">Recommendations</h6>
            <ul className="list-disc ml-5 text-sm text-gray-800 space-y-1">
              {d.recommendations.map((r, i) => (
                <li key={i} className="break-words">
                  {r}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Citations & Confidence */}
      <div className="gap-4">
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <h6 className="font-semibold mb-2">Citations</h6>
          {arr(d.citations).length ? (
            <div className="text-sm text-gray-800 space-y-1">
              {d.citations.map((c, i) => (
                <div key={i} className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-2">
                  <span>Page {isBlank(c.page) ? "—" : c.page}{c.clause ? ` · Clause ${c.clause}` : ""}</span>
                  <span className="text-gray-500 break-words">{c.reason || ""}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-gray-500">—</div>
          )}
        </section>
      </div>
    </div>
  );
}