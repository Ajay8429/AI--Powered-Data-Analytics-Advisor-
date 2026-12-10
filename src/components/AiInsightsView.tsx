import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Check,
  Copy,
  RefreshCw,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ALGORITHMS_HONESTY_DISCLAIMER } from '../lib/constants';
import { copyTextToClipboard } from '../lib/export';
import type { DashboardSection, GeminiAnalysisResponse } from '../types';

interface AiInsightsViewProps {
  section: Extract<
    DashboardSection,
    | 'objectives'
    | 'algorithms'
    | 'statistics'
    | 'preprocessing'
    | 'business'
    | 'limitations'
  >;
  analysis: GeminiAnalysisResponse | null;
  isAnalyzing: boolean;
  error: string | null;
  errorCode: string | null;
  geminiConfigured: boolean | null;
  onRetry: () => void;
  onFocusObjective: (objectiveTitle: string, targetColumn: string | null) => void;
}

export function AiInsightsView({
  section,
  analysis,
  isAnalyzing,
  error,
  errorCode,
  geminiConfigured,
  onRetry,
  onFocusObjective,
}: AiInsightsViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedObjectiveFilter, setSelectedObjectiveFilter] = useState<string>('all');

  const handleCopy = async (key: string, payload: unknown) => {
    const text =
      typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  if (isAnalyzing) {
    return (
      <div
        aria-live="polite"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
      >
        <div className="flex items-center gap-3">
          <RefreshCw
            className="w-5 h-5 text-[#6d28d9] dark:text-purple-400 animate-spin shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Consulting Gemini on your dataset profile...
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evaluating feature types, statistical patterns, leakage risks, and
              candidate modeling families
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-36 rounded-lg bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || geminiConfigured === false) {
    const isMissingOrInvalidKey =
      geminiConfigured === false || errorCode === 'AUTH_ERROR';
    return (
      <div
        role="alert"
        className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-xl p-6"
      >
        <div className="flex items-start gap-3">
          <AlertCircle
            className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isMissingOrInvalidKey
                ? 'Gemini API Secret Not Configured'
                : 'AI Advisory Request Failed'}
            </h2>
            <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 leading-relaxed">
              {error ||
                'The server-side GEMINI_API_KEY secret is not set yet.'}
            </p>
            {isMissingOrInvalidKey && (
              <div className="mt-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  How to configure GEMINI_API_KEY securely:
                </p>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>
                    Open the <strong>Settings &gt; Secrets</strong> panel in Google AI
                    Studio.
                  </li>
                  <li>
                    Add or update the server-side secret named{' '}
                    <code className="font-mono font-semibold">GEMINI_API_KEY</code>{' '}
                    with your Gemini API key.
                  </li>
                  <li>
                    Click the button below to re-verify the server connection and run
                    your analysis.
                  </li>
                </ol>
              </div>
            )}
            {!isMissingOrInvalidKey &&
              (errorCode === 'RATE_LIMIT' || errorCode === 'SERVICE_UNAVAILABLE') && (
                <div className="mt-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                  Tip: Your local Data Profile, Data Quality diagnostics, and Local Report
                  export remain fully available. To run AI synthesis now, try selecting{' '}
                  <strong>Gemini Flash Lite (Fast)</strong> in the Model selector above and
                  clicking Retry.
                </div>
              )}
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1e3a8a] hover:bg-blue-900 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              {isMissingOrInvalidKey
                ? 'Re-check Secret & Retry Analysis'
                : 'Retry Gemini Analysis'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          AI Advisory Not Yet Run
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
          Add optional business context or choose a target column in the Context
          panel above, then click Run Analysis to consult Gemini.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 px-5 py-2.5 text-xs font-semibold text-white bg-[#6d28d9] hover:bg-purple-800 rounded-lg transition-colors cursor-pointer"
        >
          Run Gemini Analysis
        </button>
      </div>
    );
  }

  const CopyButton = ({ sectionKey, data }: { sectionKey: string; data: unknown }) => {
    const isCopied = copiedKey === sectionKey;
    return (
      <button
        type="button"
        onClick={() => handleCopy(sectionKey, data)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {isCopied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            Copied
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            Copy Section
          </>
        )}
      </button>
    );
  };

  if (section === 'objectives') {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Analytical Objectives ({analysis.analyticalObjectives.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Grounded strictly in your columns; unsupervised tasks explicitly list
              Target: None
            </p>
          </div>
          <CopyButton sectionKey="objectives" data={analysis.analyticalObjectives} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {analysis.analyticalObjectives.map((obj) => (
            <article
              key={obj.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  <span className="capitalize font-semibold text-[#6d28d9] dark:text-purple-400">
                    {obj.type}
                  </span>
                  <span className="tabular-nums font-mono">
                    Priority: {obj.priority} · Feasibility: {obj.feasibilityScore}/100
                  </span>
                </div>

                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {obj.title}
                </h3>
                <p className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  “{obj.businessQuestion}”
                </p>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {obj.description}
                </p>

                <div className="mt-3 w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#6d28d9]"
                    style={{
                      width: `${Math.min(100, Math.max(0, obj.feasibilityScore))}%`,
                    }}
                  />
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Target Variable:{' '}
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {obj.targetVariable ?? 'None (Unsupervised)'}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Input Features ({obj.inputFeatures.length}):{' '}
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {obj.inputFeatures.join(', ')}
                    </span>
                  </div>
                  {obj.excludedFeatures.length > 0 && (
                    <div>
                      <span className="font-semibold text-rose-700 dark:text-rose-400">
                        Excluded Features:{' '}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {obj.excludedFeatures
                          .map((ex) => `${ex.column} (${ex.reason})`)
                          .join('; ')}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Data Preparation Requirements:{' '}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {obj.dataPreparationRequirements}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onFocusObjective(obj.title, obj.targetVariable)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1e3a8a] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  Focus &amp; Re-run This Objective
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (section === 'algorithms') {
    const visibleGroups = analysis.algorithmRecommendations.filter(
      (grp) =>
        selectedObjectiveFilter === 'all' ||
        grp.objectiveId === selectedObjectiveFilter,
    );

    return (
      <section className="space-y-6">
        {/* Prominent Honesty Disclaimer */}
        <div
          role="note"
          className="flex items-start gap-3 p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs leading-relaxed">
            <span className="font-semibold">Methodological Honesty Notice: </span>
            {ALGORITHMS_HONESTY_DISCLAIMER}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Ranked Algorithms by Objective
            </h2>
            <select
              value={selectedObjectiveFilter}
              onChange={(e) => setSelectedObjectiveFilter(e.target.value)}
              aria-label="Filter algorithms by objective"
              className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            >
              <option value="all">
                All Objectives ({analysis.algorithmRecommendations.length})
              </option>
              {analysis.algorithmRecommendations.map((grp) => (
                <option key={grp.objectiveId} value={grp.objectiveId}>
                  {grp.objectiveTitle}
                </option>
              ))}
            </select>
          </div>
          <CopyButton
            sectionKey="algorithms"
            data={analysis.algorithmRecommendations}
          />
        </div>

        {visibleGroups.map((group) => {
          const chartData = group.rankedAlgorithms.map((a) => ({
            name: a.name.length > 22 ? `${a.name.slice(0, 20)}…` : a.name,
            suitability: a.suitabilityScore,
            isTop: a.rank === 1,
          }));

          return (
            <div key={group.objectiveId} className="space-y-4">
              {/* Best Pick + Ranking Comparison Bar Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                    <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Best Pick · {group.objectiveTitle}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                    {group.bestAlgorithm.name}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {group.bestAlgorithm.detailedJustification}
                  </p>
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Comparison vs. Runner-Up:{' '}
                    </span>
                    {group.bestAlgorithm.comparisonAgainstRunnerUp}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Ranking Comparison — Suitability (fit), not accuracy
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
                    Dataset structural fit score (0–100)
                  </p>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        layout="vertical"
                        margin={{ top: 2, right: 16, left: 4, bottom: 2 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                        <XAxis
                          type="number"
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={125}
                          tick={{ fontSize: 10, fill: '#64748b' }}
                        />
                        <Tooltip
                          formatter={(val: unknown) => [
                            `${val}/100 (Fit score)`,
                            'Suitability (fit), not accuracy',
                          ]}
                        />
                        <Bar dataKey="suitability" radius={[0, 4, 4, 0]}>
                          {chartData.map((entry, idx) => (
                            <Cell
                              key={idx}
                              fill={entry.isTop ? '#1e3a8a' : '#6d28d9'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Ranked Algorithm Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {group.rankedAlgorithms.map((alg) => {
                  const isTop = alg.rank === 1;
                  return (
                    <article
                      key={`${group.objectiveId}-${alg.rank}-${alg.name}`}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                          Rank #{alg.rank} · {alg.family}
                          {isTop ? ' · Best Pick' : ''}
                        </span>
                        <span className="font-mono font-semibold text-[#1e3a8a] dark:text-blue-400 tabular-nums">
                          Suitability (fit), not accuracy: {alg.suitabilityScore}/100
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {alg.name}
                      </h4>

                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${isTop ? 'bg-[#1e3a8a]' : 'bg-[#6d28d9]'}`}
                          style={{
                            width: `${Math.min(100, Math.max(0, alg.suitabilityScore))}%`,
                          }}
                        />
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {alg.justification}
                      </p>

                      <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                        <div>
                          <div className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                            Advantages
                          </div>
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                            {alg.advantages.map((p, i) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="font-semibold text-amber-700 dark:text-amber-400 mb-1">
                            Disadvantages
                          </div>
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                            {alg.disadvantages.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                        <div>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Data Preparation Needed:{' '}
                          </span>
                          {alg.dataPreparationNeeded}
                        </div>
                        <div>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Key Hyperparameters:{' '}
                          </span>
                          <span className="font-mono">
                            {alg.keyHyperparameters.join(', ')}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Evaluation Metrics (to test):{' '}
                          </span>
                          {alg.evaluationMetrics.join(', ')}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>Qualitative expectation: {alg.expectedPerformance}</span>
                          <span>Complexity: {alg.trainingComplexity}</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    );
  }

  if (section === 'statistics') {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recommended Statistical Techniques ({analysis.statisticalTechniques.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Matched to your column types with plain-language explanations for managers
            </p>
          </div>
          <CopyButton sectionKey="statistics" data={analysis.statisticalTechniques} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {analysis.statisticalTechniques.map((tech, idx) => (
            <article
              key={idx}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5"
            >
              <div className="text-xs font-semibold text-[#6d28d9] dark:text-purple-400">
                {tech.category}
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {tech.name}
              </h3>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Columns: {tech.applicableColumns.join(', ')}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                <span className="font-semibold">In Plain English: </span>
                {tech.plainLanguageExplanation}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Why relevant:{' '}
                </span>
                {tech.whyRelevant}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  What it reveals:{' '}
                </span>
                {tech.whatItReveals}
              </p>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (section === 'preprocessing') {
    return (
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Ordered Preprocessing &amp; Validation Plan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Column-specific cleaning, leakage prevention, and train/validation split
              strategy
            </p>
          </div>
          <CopyButton
            sectionKey="preprocessing"
            data={{
              preprocessingPlan: analysis.preprocessingPlan,
              validationStrategy: analysis.validationStrategy,
            }}
          />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {analysis.preprocessingPlan.map((step) => (
            <div key={step.stepNumber} className="p-5 flex items-start gap-4">
              <div className="w-7 h-7 rounded-lg bg-[#1e3a8a] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                {step.stepNumber}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {step.stage}
                  </h3>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {step.columns.join(', ')}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#6d28d9] dark:text-purple-400">
                  Method: {step.method}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.rationale}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Validation strategy card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Validation &amp; Splitting Protocol
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                Cross-Validation Scheme
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                {analysis.validationStrategy.crossValidationScheme}
              </p>
            </div>
            <div>
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                Baseline Benchmark Model
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                {analysis.validationStrategy.baselineModel}
              </p>
            </div>
            <div>
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                Split Rationale
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                {analysis.validationStrategy.splitRationale}
              </p>
            </div>
            <div>
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                Primary Evaluation Metrics (to measure)
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                {analysis.validationStrategy.primaryMetrics.join(', ')}
              </p>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Leakage Safeguards:{' '}
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              {analysis.validationStrategy.leakageSafeguards.join(' · ')}
            </span>
          </div>
        </div>
      </section>
    );
  }

  if (section === 'business') {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Business Insights &amp; Functional Applications
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Decision-making playbooks and practical examples across business functions
            </p>
          </div>
          <CopyButton sectionKey="business" data={analysis.businessInsights} />
        </div>
        <div className="space-y-5">
          {analysis.businessInsights.map((app, idx) => {
            const funcEntries = Object.entries(app.functionalExamples || {}).filter(
              ([, v]) => typeof v === 'string' && v.trim().length > 0,
            );
            return (
              <article
                key={idx}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Estimated Qualitative Value · {app.estimatedBusinessValue}
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {app.useCase}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Expected Outcomes:{' '}
                  </span>
                  {app.expectedOutcomes}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    How Managers Use These Findings:{' '}
                  </span>
                  {app.howManagersUseFindings}
                </p>
                <div className="text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    KPIs Affected:{' '}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {app.kpisAffected.join(' · ')}
                  </span>
                </div>

                {funcEntries.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                      Practical Examples by Business Function
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {funcEntries.map(([dept, desc]) => (
                        <div
                          key={dept}
                          className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        >
                          <div className="font-semibold capitalize text-[#1e3a8a] dark:text-blue-400 mb-1">
                            {dept === 'hr' ? 'HR' : dept}
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                            {desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Implementation Steps
                  </div>
                  <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {app.implementationSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  // section === 'limitations'
  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Limitations, Risks &amp; Prioritized Next Steps
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Caveats, governance considerations, and an action roadmap before deploying
            any model
          </p>
        </div>
        <CopyButton
          sectionKey="limitations"
          data={{
            limitationsAndRisks: analysis.limitationsAndRisks,
            nextSteps: analysis.nextSteps,
          }}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          ['Data Limitations', analysis.limitationsAndRisks.dataLimitations],
          ['Model Risks', analysis.limitationsAndRisks.modelRisks],
          ['Bias & Fairness', analysis.limitationsAndRisks.biasAndFairness],
          ['Privacy & Governance', analysis.limitationsAndRisks.privacyConcerns],
          [
            'Overfitting & Causality Caveats',
            analysis.limitationsAndRisks.overfittingAndCausality,
          ],
          ['Key Assumptions', analysis.limitationsAndRisks.keyAssumptions],
        ].map(([heading, items]) => (
          <div
            key={String(heading)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
              {heading}
            </h3>
            <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {(items as string[]).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
        <div className="px-5 py-3.5 font-semibold text-sm text-slate-900 dark:text-slate-100">
          Prioritized Next Steps Roadmap
        </div>
        {analysis.nextSteps.map((step) => (
          <div key={step.priority} className="p-5 flex items-start gap-4">
            <div className="w-7 h-7 rounded-lg bg-[#6d28d9] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
              P{step.priority}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {step.action}
                </h4>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {step.ownerRole} · {step.expectedEffort}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Expected outcome: {step.outcome}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
