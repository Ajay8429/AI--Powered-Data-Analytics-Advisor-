import { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type {
  DataQualityIssue,
  IssueSeverity,
  QualityScoreBreakdown,
} from '../types';

interface QualityTabProps {
  issues: DataQualityIssue[];
  breakdown: QualityScoreBreakdown;
}

export function QualityTab({ issues, breakdown }: QualityTabProps) {
  const [severityFilter, setSeverityFilter] = useState<'All' | IssueSeverity>('All');

  const counts = useMemo(() => {
    return {
      All: issues.length,
      High: issues.filter((i) => i.severity === 'High').length,
      Medium: issues.filter((i) => i.severity === 'Medium').length,
      Low: issues.filter((i) => i.severity === 'Low').length,
    };
  }, [issues]);

  const filtered = useMemo(() => {
    if (severityFilter === 'All') return issues;
    return issues.filter((i) => i.severity === severityFilter);
  }, [issues, severityFilter]);

  const renderSeverity = (severity: IssueSeverity) => {
    if (severity === 'High') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 whitespace-nowrap">
          <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          High
        </span>
      );
    }
    if (severity === 'Medium') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Medium
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
        <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Low
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Transparent Quality Score Formula Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Data Quality Score &amp; Transparent Formula
            </h2>
            <p className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-1">
              {breakdown.formulaText}
            </p>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#1e3a8a] dark:text-blue-400 shrink-0">
            {breakdown.score}/100
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">
              Missingness Deduction
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              −{breakdown.missingPenalty} pts
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">
              Duplicate Row Deduction
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              −{breakdown.duplicatePenalty} pts
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">
              High Issues ({breakdown.highIssueCount} × 9)
            </span>
            <span className="font-mono font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
              −{breakdown.highIssuePenalty} pts
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">
              Medium Issues ({breakdown.mediumIssueCount} × 3.5)
            </span>
            <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
              −{breakdown.mediumIssuePenalty} pts
            </span>
          </div>
        </div>
      </section>

      {issues.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <CheckCircle2
            className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-3"
            aria-hidden="true"
          />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No Data Quality Issues Detected
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Your dataset passed local checks for missingness, duplicates, constant
            features, mixed types, mixed date formats, sentinels, and collinearity.
          </p>
        </div>
      ) : (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Data Quality Findings Table ({filtered.length})
            </div>
            <div
              role="group"
              aria-label="Filter issues by severity"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              {(['All', 'High', 'Medium', 'Low'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    severityFilter === sev
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {sev} ({counts[sev]})
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3 font-semibold w-24">Severity</th>
                  <th className="px-4 py-3 font-semibold min-w-[160px]">Column(s)</th>
                  <th className="px-4 py-3 font-semibold min-w-[260px]">
                    Issue &amp; Description
                  </th>
                  <th className="px-4 py-3 font-semibold min-w-[240px]">
                    Recommended Fix
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((issue) => (
                  <tr
                    key={issue.id}
                    className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3">{renderSeverity(issue.severity)}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-700 dark:text-slate-200">
                      {issue.affectedColumns.join(', ')}
                      <div className="mt-1 text-slate-500 dark:text-slate-400 font-sans tabular-nums">
                        {issue.metric}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {issue.title}
                      </div>
                      <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                        {issue.description}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 leading-relaxed">
                      {issue.recommendation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
