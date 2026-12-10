import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DatasetProfile, GeminiAnalysisResponse } from '../types';

interface OverviewTabProps {
  profile: DatasetProfile;
  analysis: GeminiAnalysisResponse | null;
  isAnalyzing: boolean;
  warnings: string[];
  onNavigateSection: (section: 'quality' | 'objectives' | 'algorithms') => void;
}

const DONUT_COLORS = [
  '#1e3a8a', // dark blue
  '#3b82f6', // blue
  '#6d28d9', // purple
  '#8b5cf6', // violet
  '#0f766e', // teal
  '#d97706', // amber
  '#64748b', // slate
  '#dc2626', // crimson
  '#475569', // neutral
];

export function OverviewTab({
  profile,
  analysis,
  isAnalyzing,
  warnings,
  onNavigateSection,
}: OverviewTabProps) {
  const columnTypeData = useMemo(() => {
    return Object.entries(profile.typeCounts)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => ({
        name: type,
        value: count,
      }));
  }, [profile.typeCounts]);

  const severityChartData = useMemo(() => {
    const high = profile.qualityIssues.filter((i) => i.severity === 'High').length;
    const medium = profile.qualityIssues.filter((i) => i.severity === 'Medium').length;
    const low = profile.qualityIssues.filter((i) => i.severity === 'Low').length;
    return [
      { severity: 'High', count: high, fill: '#dc2626' },
      { severity: 'Medium', count: medium, fill: '#d97706' },
      { severity: 'Low', count: low, fill: '#1e3a8a' },
    ];
  }, [profile.qualityIssues]);

  const missingChartData = useMemo(() => {
    return profile.columns
      .filter((c) => c.missingCount > 0)
      .sort((a, b) => b.missingPct - a.missingPct)
      .slice(0, 12)
      .map((c) => ({
        name: c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name,
        missingPct: c.missingPct,
      }));
  }, [profile.columns]);

  return (
    <div className="space-y-6">
      {warnings.length > 0 && (
        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1">
          {warnings.map((w, idx) => (
            <p key={idx} className="text-xs text-slate-700 dark:text-slate-300">
              {w}
            </p>
          ))}
        </div>
      )}

      {/* 6 KPI Cards */}
      <section
        aria-label="Key dataset metrics"
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4"
      >
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Rows</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {profile.totalRows.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.isSampled
              ? `Profiled ${profile.profiledRows.toLocaleString()} sample`
              : '100% profiled locally'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Columns</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {profile.totalColumns}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.typeCounts.identifier} ID · {profile.typeCounts.constant} constant
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Missing %</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {profile.totalMissingPct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.totalMissingCells.toLocaleString()} missing cells
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Duplicates</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {profile.duplicateRowCount.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.duplicateRowPct}% of rows
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Quality Score
          </div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1e3a8a] dark:text-blue-400">
            {profile.localQualityScore}/100
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('quality')}
            className="mt-1 text-[11px] text-[#1e3a8a] dark:text-blue-400 hover:underline cursor-pointer"
          >
            View formula &amp; issues
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            AI Readiness Score
          </div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#6d28d9] dark:text-purple-400">
            {analysis ? `${analysis.datasetSummary.readinessScore}/100` : isAnalyzing ? '…' : '—'}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('objectives')}
            className="mt-1 text-[11px] text-[#6d28d9] dark:text-purple-400 hover:underline cursor-pointer"
          >
            {analysis
              ? `${analysis.analyticalObjectives.length} objectives ready`
              : isAnalyzing
                ? 'Consulting Gemini...'
                : 'Open AI Objectives'}
          </button>
        </div>
      </section>

      {/* Executive Summary Banner from Gemini */}
      {analysis && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-semibold text-[#6d28d9] dark:text-purple-400">
            Domain Hypothesis · {analysis.datasetSummary.domainGuess}
          </div>
          <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            {analysis.datasetSummary.rowRepresentation}
          </h2>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {analysis.datasetSummary.readinessReasoning}
          </p>
        </section>
      )}

      {/* Three Overview Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 1. Column-Type Donut Chart */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Column Types Breakdown
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
            Inferred data schema across {profile.totalColumns} columns
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={columnTypeData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {columnTypeData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  verticalAlign="bottom"
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 2. Quality Issues by Severity Chart */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Quality Issues by Severity
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
            {profile.qualityIssues.length} local diagnostic findings
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={severityChartData}
                margin={{ top: 10, right: 16, left: -12, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                <XAxis
                  dataKey="severity"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {severityChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 3. Missing-Value Bar Chart */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Missing Values by Column (%)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
            Top columns with incomplete records
          </p>
          {missingChartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              Zero missing values detected across all columns.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={missingChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 18, left: 6, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={105}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <Tooltip formatter={(v: unknown) => [`${v}%`, 'Missing']} />
                  <Bar dataKey="missingPct" fill="#6d28d9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
