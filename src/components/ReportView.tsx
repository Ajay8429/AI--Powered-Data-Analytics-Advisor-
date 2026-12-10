import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileJson,
  FileText,
  Printer,
} from 'lucide-react';
import { ALGORITHMS_HONESTY_DISCLAIMER } from '../lib/constants';
import {
  copyTextToClipboard,
  exportReportAsJson,
  exportReportAsMarkdown,
  generateMarkdownReport,
} from '../lib/export';
import type { DatasetProfile, GeminiAnalysisResponse } from '../types';

interface ReportViewProps {
  profile: DatasetProfile;
  analysis: GeminiAnalysisResponse | null;
}

export function ReportView({ profile, analysis }: ReportViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  return (
    <div className="space-y-6">
      {/* Export action toolbar */}
      <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Executive Advisory Report
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Print-optimized PDF, Markdown, or JSON export for{' '}
            <span className="font-mono">{profile.fileName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1e3a8a] hover:bg-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={() => exportReportAsMarkdown(profile, analysis)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Markdown (.md)
          </button>
          <button
            type="button"
            onClick={() => exportReportAsJson(profile, analysis)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
            JSON (.json)
          </button>
          <button
            type="button"
            onClick={() =>
              void handleCopy('all', generateMarkdownReport(profile, analysis))
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedKey === 'all' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy All
              </>
            )}
          </button>
        </div>
      </div>

      {/* Printable & Previewable Unified Brief */}
      <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-8">
        <header className="border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            AI-Powered Data Analytics Advisory Report · {profile.fileName} ·{' '}
            {(profile.fileSizeBytes / 1024).toFixed(1)} KB
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1">
            {analysis
              ? analysis.datasetSummary.domainGuess
              : `Dataset Diagnostic Report — ${profile.fileName}`}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {analysis
              ? analysis.datasetSummary.rowRepresentation
              : 'Deterministic local data profiling and quality audit summary.'}
          </p>

          {/* Mandatory Honesty Disclaimer */}
          <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{ALGORITHMS_HONESTY_DISCLAIMER}</span>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs tabular-nums font-mono">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block font-sans">
                Rows / Cols
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {profile.totalRows.toLocaleString()} × {profile.totalColumns}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block font-sans">
                Missing / Dupes
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {profile.totalMissingPct}% / {profile.duplicateRowPct}%
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block font-sans">
                Local Quality Score
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {profile.localQualityScore}/100
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block font-sans">
                AI Readiness Score
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {analysis ? `${analysis.datasetSummary.readinessScore}/100` : 'Pending'}
              </span>
            </div>
          </div>
        </header>

        {/* 1. Local Column Schema & Data Quality Findings */}
        <section className="print-break-inside-avoid space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              1. Local Schema &amp; Data Quality Findings ({profile.qualityIssues.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                void handleCopy(
                  'quality',
                  JSON.stringify(
                    {
                      qualityScoreBreakdown: profile.qualityScoreBreakdown,
                      qualityIssues: profile.qualityIssues,
                    },
                    null,
                    2,
                  ),
                )
              }
              className="no-print text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {copiedKey === 'quality' ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2 font-semibold">Column</th>
                  <th className="px-3 py-2 font-semibold">Type</th>
                  <th className="px-3 py-2 font-semibold text-right">Missing %</th>
                  <th className="px-3 py-2 font-semibold text-right">Unique</th>
                  <th className="px-3 py-2 font-semibold">Key Statistics</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {profile.columns.map((col) => {
                  let summary = '—';
                  if (col.numeric) {
                    summary = `min=${col.numeric.min}, med=${col.numeric.median}, max=${col.numeric.max}, skew=${col.numeric.skewness}`;
                  } else if (col.categorical?.topValues[0]) {
                    summary = `top="${col.categorical.topValues[0].value}" (${col.categorical.topValues[0].percentage}%)`;
                  } else if (col.datetime) {
                    summary = `${col.datetime.min} → ${col.datetime.max} (${col.datetime.inferredFrequency})`;
                  } else if (col.text) {
                    summary = `avg ${col.text.avgLength} chars`;
                  }
                  return (
                    <tr key={col.name}>
                      <td className="px-3 py-1.5 font-medium text-slate-900 dark:text-slate-100">
                        {col.name}
                      </td>
                      <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                        {col.inferredType}
                        {col.isMixedType ? ' (mixed)' : ''}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {col.missingPct}%
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {col.uniqueCount.toLocaleString()}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                        {summary}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {profile.qualityScoreBreakdown.formulaText}
          </p>
          {profile.qualityIssues.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              No local data quality issues detected.
            </p>
          ) : (
            <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {profile.qualityIssues.map((q) => (
                <li key={q.id}>
                  <span className="font-semibold">
                    [{q.severity}] {q.title}
                  </span>{' '}
                  (<span className="font-mono">{q.affectedColumns.join(', ')}</span>):{' '}
                  {q.description} <em>Fix:</em> {q.recommendation}
                </li>
              ))}
            </ul>
          )}
        </section>

        {!analysis ? (
          <section className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-300">
            AI advisory recommendations have not been generated yet for this session. You
            can still export the complete local profile and quality audit above as PDF,
            Markdown, or JSON, or open any AI Objectives tab to run Gemini synthesis.
          </section>
        ) : (
          <>
            {/* 2. Objectives & Ranked Algorithms */}
            <section className="print-break-inside-avoid space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  2. Analytical Objectives &amp; Ranked Algorithms
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'objectives',
                      JSON.stringify(
                        {
                          objectives: analysis.analyticalObjectives,
                          algorithms: analysis.algorithmRecommendations,
                        },
                        null,
                        2,
                      ),
                    )
                  }
                  className="no-print text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedKey === 'objectives' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="space-y-4">
                {analysis.analyticalObjectives.map((obj) => {
                  const algGroup = analysis.algorithmRecommendations.find(
                    (a) => a.objectiveId === obj.id || a.objectiveTitle === obj.title,
                  );
                  return (
                    <div
                      key={obj.id}
                      className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {obj.title}
                        </h3>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {obj.type} · Priority: {obj.priority} · Feasibility:{' '}
                          {obj.feasibilityScore}/100
                        </span>
                      </div>
                      <p className="font-medium text-slate-700 dark:text-slate-200">
                        {obj.businessQuestion}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">
                        {obj.description}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">
                        <span className="font-semibold">Target:</span>{' '}
                        <span className="font-mono">
                          {obj.targetVariable ?? 'None (Unsupervised)'}
                        </span>{' '}
                        · <span className="font-semibold">Inputs:</span>{' '}
                        <span className="font-mono">{obj.inputFeatures.join(', ')}</span>
                      </p>
                      {obj.excludedFeatures.length > 0 && (
                        <p className="text-rose-700 dark:text-rose-400">
                          <span className="font-semibold">Excluded:</span>{' '}
                          {obj.excludedFeatures
                            .map((ex) => `${ex.column} (${ex.reason})`)
                            .join('; ')}
                        </p>
                      )}
                      {algGroup && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-slate-700 dark:text-slate-200">
                          <p>
                            <span className="font-semibold">Best Pick:</span>{' '}
                            {algGroup.bestAlgorithm.name} —{' '}
                            {algGroup.bestAlgorithm.detailedJustification}{' '}
                            <span className="text-slate-500 dark:text-slate-400">
                              (vs. Runner-Up:{' '}
                              {algGroup.bestAlgorithm.comparisonAgainstRunnerUp})
                            </span>
                          </p>
                          <ol className="space-y-1.5 pl-4 list-decimal text-slate-600 dark:text-slate-300">
                            {algGroup.rankedAlgorithms.map((r) => (
                              <li key={`${algGroup.objectiveId}-${r.rank}-${r.name}`}>
                                <span className="font-semibold text-slate-800 dark:text-slate-100">
                                  {r.name}
                                </span>{' '}
                                ({r.family}) — Suitability (fit), not accuracy:{' '}
                                <span className="font-mono font-semibold tabular-nums">
                                  {r.suitabilityScore}/100
                                </span>
                                . {r.justification} Metrics to test:{' '}
                                {r.evaluationMetrics.join(', ')}. Expectation:{' '}
                                {r.expectedPerformance}.
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 3. Preprocessing & Validation */}
            <section className="print-break-inside-avoid space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Preprocessing &amp; Validation Strategy
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'prep',
                      JSON.stringify(
                        {
                          preprocessingPlan: analysis.preprocessingPlan,
                          validationStrategy: analysis.validationStrategy,
                        },
                        null,
                        2,
                      ),
                    )
                  }
                  className="no-print text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedKey === 'prep' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Validation Scheme:
                  </span>{' '}
                  {analysis.validationStrategy.crossValidationScheme} ·{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Baseline:
                  </span>{' '}
                  {analysis.validationStrategy.baselineModel} ·{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Metrics:
                  </span>{' '}
                  {analysis.validationStrategy.primaryMetrics.join(', ')}
                </p>
                <p>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Split Rationale &amp; Leakage Safeguards:
                  </span>{' '}
                  {analysis.validationStrategy.splitRationale} ·{' '}
                  {analysis.validationStrategy.leakageSafeguards.join('; ')}
                </p>
              </div>
              <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {analysis.preprocessingPlan.map((step) => (
                  <li key={step.stepNumber}>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {step.stage}
                    </span>{' '}
                    (<span className="font-mono">{step.columns.join(', ')}</span>):{' '}
                    {step.method} — {step.rationale}
                  </li>
                ))}
              </ol>
            </section>

            {/* 4. Statistical Techniques & Business Insights */}
            <section className="print-break-inside-avoid space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  4. Statistical Techniques &amp; Business Insights
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'business',
                      JSON.stringify(
                        {
                          statisticalTechniques: analysis.statisticalTechniques,
                          businessInsights: analysis.businessInsights,
                        },
                        null,
                        2,
                      ),
                    )
                  }
                  className="no-print text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedKey === 'business' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="space-y-4 text-xs">
                <div className="space-y-2">
                  <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                    Statistical Methods
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    {analysis.statisticalTechniques.map((t, i) => (
                      <li key={i}>
                        <span className="font-semibold">{t.name}</span> ({t.category} ·{' '}
                        <span className="font-mono">{t.applicableColumns.join(', ')}</span>
                        ): {t.plainLanguageExplanation} {t.whatItReveals}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3">
                  <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                    Business Insights &amp; Functional Examples
                  </h3>
                  {analysis.businessInsights.map((b, i) => {
                    const funcExamples = Object.entries(b.functionalExamples || {}).filter(
                      ([, v]) => typeof v === 'string' && v.trim().length > 0,
                    );
                    return (
                      <div
                        key={i}
                        className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1 text-slate-600 dark:text-slate-300"
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {b.useCase} ({b.estimatedBusinessValue})
                        </div>
                        <p>
                          <span className="font-semibold">Expected Outcomes:</span>{' '}
                          {b.expectedOutcomes}
                        </p>
                        <p>
                          <span className="font-semibold">How Managers Use Findings:</span>{' '}
                          {b.howManagersUseFindings}
                        </p>
                        <p>
                          <span className="font-semibold">KPIs:</span>{' '}
                          {b.kpisAffected.join(' · ')}
                        </p>
                        {funcExamples.length > 0 && (
                          <div className="pt-1 space-y-0.5">
                            {funcExamples.map(([dept, txt]) => (
                              <p key={dept}>
                                <span className="font-semibold uppercase">{dept}:</span>{' '}
                                {txt}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 5. Limitations & Next Steps */}
            <section className="print-break-inside-avoid space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  5. Limitations &amp; Prioritized Next Steps
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'risks',
                      JSON.stringify(
                        {
                          limitationsAndRisks: analysis.limitationsAndRisks,
                          nextSteps: analysis.nextSteps,
                        },
                        null,
                        2,
                      ),
                    )
                  }
                  className="no-print text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedKey === 'risks' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <h3 className="font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Limitations, Bias &amp; Caveats
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    {analysis.limitationsAndRisks.dataLimitations.map((l, i) => (
                      <li key={`dl-${i}`}>{l}</li>
                    ))}
                    {analysis.limitationsAndRisks.modelRisks.map((l, i) => (
                      <li key={`mr-${i}`}>{l}</li>
                    ))}
                    {analysis.limitationsAndRisks.biasAndFairness.map((l, i) => (
                      <li key={`bf-${i}`}>{l}</li>
                    ))}
                    {analysis.limitationsAndRisks.privacyConcerns.map((l, i) => (
                      <li key={`pc-${i}`}>{l}</li>
                    ))}
                    {analysis.limitationsAndRisks.overfittingAndCausality.map((l, i) => (
                      <li key={`oc-${i}`}>{l}</li>
                    ))}
                    {analysis.limitationsAndRisks.keyAssumptions.map((l, i) => (
                      <li key={`ka-${i}`}>{l}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Action Roadmap
                  </h3>
                  <ol className="list-decimal pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    {analysis.nextSteps.map((s) => (
                      <li key={s.priority}>
                        <span className="font-semibold">{s.action}</span> ({s.ownerRole},{' '}
                        {s.expectedEffort}) — {s.outcome}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </section>
          </>
        )}
      </article>
    </div>
  );
}
