import { useState } from 'react';
import {
  ListFilter,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

const SUBTYPE_BADGE_STYLES = {
  Security: 'border-rose-200 bg-rose-50 text-rose-800',
  Performance: 'border-amber-200 bg-amber-50 text-amber-800',
  Usability: 'border-sky-200 bg-sky-50 text-sky-800',
  Availability: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Operational: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  'Look & Feel': 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800',
  Scalability: 'border-orange-200 bg-orange-50 text-orange-800',
  Maintainability: 'border-cyan-200 bg-cyan-50 text-cyan-800',
  Legal: 'border-slate-300 bg-slate-100 text-slate-800',
  'Fault Tolerance': 'border-red-200 bg-red-50 text-red-800',
  Portability: 'border-teal-200 bg-teal-50 text-teal-800',
  'Generic NFR': 'border-violet-200 bg-violet-50 text-violet-800',
};

function getSubtypeStyle(subtype) {
  return SUBTYPE_BADGE_STYLES[subtype] || 'border-violet-200 bg-violet-50 text-violet-800';
}

export default function MlClassificationSection({ mlClassification }) {
  const [showModelInfo, setShowModelInfo] = useState(false);

  const isAvailable = Boolean(mlClassification?.available);
  const statements = Array.isArray(mlClassification?.statements)
    ? mlClassification.statements
    : [];
  const summary = mlClassification?.summary || null;
  const modelInfo = mlClassification?.modelInfo || null;
  const subtypeEntries = Object.entries(summary?.nfrSubtypeCounts || {});

  return (
    <section aria-labelledby="requirement-classification-heading" className="card p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <ListFilter className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2
              id="requirement-classification-heading"
              className="font-heading text-lg font-bold text-ink"
            >
              Requirement Classification
            </h2>
            {isAvailable && summary && (
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                {summary.totalStatements}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Automatically categorizes your submitted statements into Functional and Non-Functional
            requirements with quality subtypes.
          </p>
        </div>

        {modelInfo && (
          <button
            type="button"
            onClick={() => setShowModelInfo((open) => !open)}
            aria-expanded={showModelInfo}
            aria-controls="ml-model-info-panel"
            className="btn-ghost text-xs"
          >
            Model Information
            {showModelInfo ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Optional Collapsed Model Information */}
      {showModelInfo && modelInfo && (
        <div
          id="ml-model-info-panel"
          className="mt-3 rounded-xl border border-slate-200/80 bg-surface-subtle px-4 py-3 text-xs text-ink-secondary"
        >
          <p className="font-semibold text-ink">Classification Model Details</p>
          <ul className="mt-1.5 space-y-1">
            <li>
              <strong className="text-ink">Stage 1 (FR vs. NFR):</strong>{' '}
              {modelInfo.stage1?.algorithm || 'TF-IDF + LinearSVC (balanced)'}
            </li>
            <li>
              <strong className="text-ink">Stage 2 (NFR Subtypes):</strong>{' '}
              {modelInfo.stage2?.algorithm || 'TF-IDF + LinearSVC (balanced)'}
            </li>
            <li className="text-ink-muted">
              Predictions are deterministic class labels produced by the trained two-stage
              classification pipeline without probability scores.
            </li>
          </ul>
        </div>
      )}

      {/* Summary Counts */}
      {isAvailable && summary && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-surface-subtle/60 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Total Classified
            </p>
            <p className="mt-1 font-heading text-xl font-bold text-ink">
              {summary.totalStatements}
            </p>
          </div>
          <div className="rounded-xl border border-blue-200/90 bg-blue-50/50 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-800">
              Functional (FR)
            </p>
            <p className="mt-1 font-heading text-xl font-bold text-blue-900">
              {summary.functionalCount}
            </p>
          </div>
          <div className="rounded-xl border border-violet-200/90 bg-violet-50/50 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-800">
              Non-Functional (NFR)
            </p>
            <p className="mt-1 font-heading text-xl font-bold text-violet-900">
              {summary.nonFunctionalCount}
            </p>
          </div>
        </div>
      )}

      {/* NFR Subtype Breakdown */}
      {isAvailable && subtypeEntries.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink-muted">NFR Subtypes:</span>
          {subtypeEntries.map(([subtype, count]) => (
            <span
              key={subtype}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getSubtypeStyle(
                subtype
              )}`}
            >
              <span>{subtype}</span>
              <span className="opacity-75">({count})</span>
            </span>
          ))}
        </div>
      )}

      {/* Unavailable / Empty States */}
      {!mlClassification ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-xs text-ink-secondary">
          Requirement classification results are not available for this saved brief. Run a new
          analysis to classify the project statements.
        </div>
      ) : !isAvailable ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Requirement classification unavailable</p>
            <p className="mt-0.5 text-amber-800">
              {mlClassification.error ||
                'Classification could not be completed for this request.'}
            </p>
          </div>
        </div>
      ) : statements.length === 0 ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-xs text-ink-secondary">
          No individual requirement statements were detected to classify.
        </div>
      ) : (
        /* Classification Table (Desktop) + Stacked Cards (Mobile) */
        <div className="mt-4">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="requirement-classification-heading"
            className="hidden overflow-x-auto rounded-xl border border-slate-200 sm:block"
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-surface-subtle text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="w-10 border-b border-slate-200 px-3.5 py-2.5">
                    #
                  </th>
                  <th scope="col" className="border-b border-slate-200 px-3.5 py-2.5">
                    Requirement Statement
                  </th>
                  <th scope="col" className="w-52 border-b border-slate-200 px-3.5 py-2.5">
                    Requirement Type
                  </th>
                  <th scope="col" className="w-44 border-b border-slate-200 px-3.5 py-2.5">
                    NFR Subtype
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {statements.map((item, idx) => {
                  const isNfr = item.requirementType === 'Non-Functional Requirement';
                  return (
                    <tr
                      key={`${idx}-${item.text.slice(0, 24)}`}
                      className={isNfr ? 'bg-violet-50/15 hover:bg-violet-50/35' : 'hover:bg-blue-50/30'}
                    >
                      <td className="px-3.5 py-3 align-top text-xs font-medium text-ink-muted">
                        {idx + 1}
                      </td>
                      <th
                        scope="row"
                        className="px-3.5 py-3 align-top text-sm font-normal leading-relaxed text-ink"
                      >
                        {item.text}
                      </th>
                      <td className="px-3.5 py-3 align-top">
                        {isNfr ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Non-Functional (NFR)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                            Functional (FR)
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 align-top">
                        {isNfr && item.nfrSubtype ? (
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getSubtypeStyle(
                              item.nfrSubtype
                            )}`}
                          >
                            {item.nfrSubtype}
                          </span>
                        ) : (
                          <span className="text-xs text-ink-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="space-y-2.5 sm:hidden">
            {statements.map((item, idx) => {
              const isNfr = item.requirementType === 'Non-Functional Requirement';
              return (
                <div
                  key={`mobile-${idx}-${item.text.slice(0, 24)}`}
                  className={`rounded-xl border p-3.5 ${
                    isNfr
                      ? 'border-violet-200/80 bg-violet-50/25'
                      : 'border-blue-200/80 bg-blue-50/25'
                  }`}
                >
                  <p className="text-xs font-semibold text-ink-muted">Requirement #{idx + 1}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink">{item.text}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {isNfr ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Non-Functional (NFR)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Functional (FR)
                      </span>
                    )}
                    {isNfr && item.nfrSubtype && (
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getSubtypeStyle(
                          item.nfrSubtype
                        )}`}
                      >
                        {item.nfrSubtype}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
