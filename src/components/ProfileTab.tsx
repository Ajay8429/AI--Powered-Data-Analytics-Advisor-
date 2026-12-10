import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ColumnProfile, ColumnType, DatasetProfile } from '../types';

interface ProfileTabProps {
  profile: DatasetProfile;
  warnings: string[];
}

type SortField = 'index' | 'name' | 'inferredType' | 'missingPct' | 'uniqueCount';

const TYPE_OPTIONS: Array<{ value: 'all' | ColumnType; label: string }> = [
  { value: 'all', label: 'All Types' },
  { value: 'numeric-continuous', label: 'Numeric (Continuous)' },
  { value: 'numeric-discrete', label: 'Numeric (Discrete)' },
  { value: 'categorical', label: 'Categorical' },
  { value: 'binary', label: 'Binary' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'datetime', label: 'Datetime' },
  { value: 'text', label: 'Text' },
  { value: 'identifier', label: 'Identifier' },
  { value: 'constant', label: 'Constant' },
];

export function ProfileTab({ profile, warnings }: ProfileTabProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ColumnType>('all');
  const [sortField, setSortField] = useState<SortField>('index');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedColumn, setSelectedColumn] = useState<ColumnProfile | null>(null);

  const filteredColumns = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = profile.columns.filter((col) => {
      if (typeFilter !== 'all' && col.inferredType !== typeFilter) return false;
      if (q && !col.name.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'index') cmp = a.index - b.index;
      else if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'inferredType')
        cmp = a.inferredType.localeCompare(b.inferredType);
      else if (sortField === 'missingPct') cmp = a.missingPct - b.missingPct;
      else if (sortField === 'uniqueCount') cmp = a.uniqueCount - b.uniqueCount;
      return sortAsc ? cmp : -cmp;
    });
  }, [profile.columns, search, typeFilter, sortField, sortAsc]);

  const missingChartData = useMemo(() => {
    return profile.columns
      .filter((c) => c.missingCount > 0)
      .sort((a, b) => b.missingPct - a.missingPct)
      .slice(0, 15)
      .map((c) => ({
        name: c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name,
        fullName: c.name,
        missingPct: c.missingPct,
        missingCount: c.missingCount,
      }));
  }, [profile.columns]);

  const outlierSummary = useMemo(() => {
    return profile.columns
      .filter((c) => c.numeric && c.numeric.outlierCount > 0)
      .sort((a, b) => (b.numeric?.outlierCount ?? 0) - (a.numeric?.outlierCount ?? 0));
  }, [profile.columns]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'index' || field === 'name');
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  return (
    <div className="space-y-6">
      {/* Ingestion notices */}
      {warnings.length > 0 && (
        <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1">
          {warnings.map((w, idx) => (
            <p key={idx} className="text-xs text-slate-700 dark:text-slate-300">
              {w}
            </p>
          ))}
        </div>
      )}

      {/* KPI Strip */}
      <section aria-label="Dataset summary metrics" className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Rows
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums font-mono">
            {profile.totalRows.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.isSampled
              ? `Sampled ${profile.profiledRows.toLocaleString()}`
              : `Est. ${formatBytes(profile.memoryEstimateBytes)}`}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Columns
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums font-mono">
            {profile.totalColumns}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.typeCounts['numeric-continuous'] +
              profile.typeCounts['numeric-discrete']}{' '}
            numeric · {profile.typeCounts.categorical + profile.typeCounts.binary} cat
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Missing Cells
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums font-mono">
            {profile.totalMissingPct}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.totalMissingCells.toLocaleString()} empty cells
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Duplicate Rows
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums font-mono">
            {profile.duplicateRowCount.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.duplicateRowPct}% of rows
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Data Hygiene Score
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums font-mono">
            {profile.localQualityScore}/100
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {profile.qualityIssues.filter((i) => i.severity === 'High').length} high ·{' '}
            {profile.qualityIssues.filter((i) => i.severity === 'Medium').length} med
            issues
          </div>
        </div>
      </section>

      {/* Column Explorer Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Column Explorer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any column row to inspect its distribution chart and detailed
              statistics
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search columns..."
                aria-label="Search columns"
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1e3a8a] w-48"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | ColumnType)}
              aria-label="Filter columns by inferred type"
              className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1e3a8a]"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-4 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Column <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort('inferredType')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Inferred Type <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('missingPct')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-auto"
                  >
                    Missing <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('uniqueCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-auto"
                  >
                    Unique <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-2.5 font-semibold">Distribution Summary</th>
                <th className="px-4 py-2.5 font-semibold text-right w-16">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredColumns.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500 dark:text-slate-400"
                  >
                    No columns match the active filter.
                  </td>
                </tr>
              ) : (
                filteredColumns.map((col) => {
                  let summary = '—';
                  if (col.numeric) {
                    summary = `min ${col.numeric.min} · med ${col.numeric.median} · max ${col.numeric.max}`;
                  } else if (col.categorical && col.categorical.topValues.length > 0) {
                    const top = col.categorical.topValues[0];
                    summary = `top: "${top.value}" (${top.percentage}%)`;
                  } else if (col.datetime) {
                    summary = `${col.datetime.min} → ${col.datetime.max} (${col.datetime.inferredFrequency})`;
                  } else if (col.text) {
                    summary = `avg ${col.text.avgLength} chars`;
                  }

                  return (
                    <tr
                      key={col.name}
                      onClick={() => setSelectedColumn(col)}
                      className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100 max-w-[220px] truncate">
                        {col.name}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <span>{col.inferredType}</span>
                        {col.isMixedType && (
                          <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-medium">
                            · mixed
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {col.missingPct}% ({col.missingCount.toLocaleString()})
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {col.uniqueCount.toLocaleString()} ({col.uniquePct}%)
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 font-mono text-[11px] max-w-[260px] truncate tabular-nums">
                        {summary}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#1e3a8a] dark:text-blue-400">
                        <ChevronRight className="w-4 h-4 inline" aria-hidden="true" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Visual Analytics Row: Missing Values + Outlier Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Missing Values by Column
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Top columns sorted by missingness percentage
          </p>
          {missingChartData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              Zero missing values detected across all columns.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={missingChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    unit="%"
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [`${value}%`, 'Missing']}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                    }}
                  />
                  <Bar dataKey="missingPct" fill="#6d28d9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Numeric Outlier Summary (1.5×IQR Rule)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Columns containing values beyond [Q1 − 1.5×IQR, Q3 + 1.5×IQR]
          </p>
          {outlierSummary.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              No IQR outliers detected in numeric columns.
            </div>
          ) : (
            <div className="overflow-y-auto max-h-64">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2 font-semibold">Column</th>
                    <th className="py-2 font-semibold text-right">Outliers</th>
                    <th className="py-2 font-semibold text-right">Skewness</th>
                    <th className="py-2 font-semibold text-right">IQR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {outlierSummary.map((col) => (
                    <tr
                      key={col.name}
                      onClick={() => setSelectedColumn(col)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="py-2 font-medium text-slate-900 dark:text-slate-100 truncate max-w-[160px]">
                        {col.name}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                        {col.numeric?.outlierCount.toLocaleString()}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {col.numeric?.skewness}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {col.numeric?.iqr}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Correlation Heatmap */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pearson Correlation Matrix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Computed across up to 30 highest-variance numeric features ·{' '}
              {profile.correlations.highPairs.length} pair(s) with |r| ≥ 0.80
            </p>
          </div>
        </div>

        {profile.correlations.columns.length < 2 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
            At least 2 numeric columns are required to compute a correlation matrix.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="border-collapse text-[11px] font-mono tabular-nums">
              <thead>
                <tr>
                  <th className="p-2 text-left text-slate-500 dark:text-slate-400 min-w-[120px]">
                    Feature
                  </th>
                  {profile.correlations.columns.map((col) => (
                    <th
                      key={col}
                      title={col}
                      className="p-2 font-medium text-slate-700 dark:text-slate-300 max-w-[90px] truncate text-center"
                    >
                      {col.length > 10 ? `${col.slice(0, 9)}…` : col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {profile.correlations.columns.map((rowName, i) => (
                  <tr key={rowName}>
                    <td
                      title={rowName}
                      className="p-2 font-medium text-slate-700 dark:text-slate-300 truncate max-w-[140px]"
                    >
                      {rowName}
                    </td>
                    {profile.correlations.matrix[i].map((r, j) => {
                      const absR = Math.abs(r);
                      const isDiag = i === j;
                      const bg = isDiag
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        : r >= 0.8
                          ? 'bg-[#1e3a8a] text-white font-semibold'
                          : r >= 0.4
                            ? 'bg-blue-100 dark:bg-blue-950/80 text-[#1e3a8a] dark:text-blue-200'
                            : r <= -0.8
                              ? 'bg-rose-600 text-white font-semibold'
                              : r <= -0.4
                                ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-900 dark:text-rose-200'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400';

                      return (
                        <td
                          key={`${i}-${j}`}
                          title={`${rowName} vs ${profile.correlations.columns[j]}: r = ${r}`}
                          className={`p-2 text-center border border-slate-200 dark:border-slate-800 min-w-[54px] ${bg} ${
                            absR >= 0.8 && !isDiag ? 'ring-1 ring-inset ring-white/30' : ''
                          }`}
                        >
                          {r.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Per-column Detail Drawer */}
      {selectedColumn && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="column-drawer-title"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
          onClick={() => setSelectedColumn(null)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Column #{selectedColumn.index + 1} · {selectedColumn.inferredType}
                </div>
                <h2
                  id="column-drawer-title"
                  className="text-lg font-bold text-slate-900 dark:text-slate-50 truncate mt-0.5"
                >
                  {selectedColumn.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedColumn(null)}
                aria-label="Close column details"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              {/* Overview grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 dark:text-slate-400">Non-Null</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                    {selectedColumn.nonNullCount.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 dark:text-slate-400">Missing</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                    {selectedColumn.missingCount.toLocaleString()} (
                    {selectedColumn.missingPct}%)
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 dark:text-slate-400">Unique Values</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                    {selectedColumn.uniqueCount.toLocaleString()} (
                    {selectedColumn.uniquePct}%)
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 dark:text-slate-400">Sentinels</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                    {selectedColumn.sentinelCount.toLocaleString()}
                  </div>
                </div>
              </div>

              {selectedColumn.mixedTypeDetails && (
                <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
                  Mixed Type Flag: {selectedColumn.mixedTypeDetails}
                </div>
              )}

              {/* Numeric stats + histogram */}
              {selectedColumn.numeric && (
                <>
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                      Value Distribution (Histogram)
                    </h3>
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={selectedColumn.numeric.histogram}>
                          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 10, fill: '#64748b' }}
                            interval={0}
                            angle={-25}
                            textAnchor="end"
                            height={52}
                          />
                          <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                      Descriptive Statistics
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs border-t border-slate-200 dark:border-slate-800 pt-3">
                      {[
                        ['Minimum', selectedColumn.numeric.min],
                        ['Maximum', selectedColumn.numeric.max],
                        ['Mean', selectedColumn.numeric.mean],
                        ['Median', selectedColumn.numeric.median],
                        ['Std Dev', selectedColumn.numeric.std],
                        ['Q1 (25th)', selectedColumn.numeric.q1],
                        ['Q3 (75th)', selectedColumn.numeric.q3],
                        ['IQR', selectedColumn.numeric.iqr],
                        ['Skewness', selectedColumn.numeric.skewness],
                        ['Excess Kurtosis', selectedColumn.numeric.kurtosis],
                        ['Outliers (IQR)', selectedColumn.numeric.outlierCount],
                        ['Zeros / Negatives', `${selectedColumn.numeric.zeroCount} / ${selectedColumn.numeric.negativeCount}`],
                      ].map(([label, val]) => (
                        <div
                          key={String(label)}
                          className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/70 py-1.5"
                        >
                          <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                          <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                            {val}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </>
              )}

              {/* Categorical top values */}
              {selectedColumn.categorical && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                    Top Categories ({selectedColumn.categorical.cardinality} unique)
                  </h3>
                  {selectedColumn.categorical.topValues.length > 0 && (
                    <div className="h-52 w-full mb-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={selectedColumn.categorical.topValues}
                          layout="vertical"
                          margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                          <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                          <YAxis
                            type="category"
                            dataKey="value"
                            width={110}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                          />
                          <Tooltip />
                          <Bar dataKey="count" fill="#6d28d9" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <div className="space-y-1.5 text-xs">
                    {selectedColumn.categorical.classImbalanceRatio !== null && (
                      <p className="text-slate-600 dark:text-slate-300 tabular-nums">
                        Class imbalance ratio:{' '}
                        <span className="font-mono font-semibold">
                          {selectedColumn.categorical.classImbalanceRatio}:1
                        </span>
                      </p>
                    )}
                    {selectedColumn.categorical.hasInconsistentCasing && (
                      <p className="text-amber-700 dark:text-amber-400">
                        Inconsistent casing detected across category labels.
                      </p>
                    )}
                    {selectedColumn.categorical.hasWhitespaceIssues && (
                      <p className="text-amber-700 dark:text-amber-400">
                        Leading, trailing, or repeated internal whitespace detected.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Datetime stats */}
              {selectedColumn.datetime && (
                <dl className="space-y-2 text-xs border-t border-slate-200 dark:border-slate-800 pt-3">
                  <div className="flex justify-between py-1">
                    <dt className="text-slate-500 dark:text-slate-400">Earliest Date</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100">
                      {selectedColumn.datetime.min}
                    </dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-slate-500 dark:text-slate-400">Latest Date</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100">
                      {selectedColumn.datetime.max}
                    </dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-slate-500 dark:text-slate-400">Time Span</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                      {selectedColumn.datetime.spanDays.toLocaleString()} days
                    </dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Inferred Cadence
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100">
                      {selectedColumn.datetime.inferredFrequency}
                    </dd>
                  </div>
                  {selectedColumn.datetime.detectedFormats.length > 0 && (
                    <div className="flex justify-between gap-4 py-1">
                      <dt className="text-slate-500 dark:text-slate-400 shrink-0">
                        Detected Format(s)
                      </dt>
                      <dd className="font-mono text-right text-slate-900 dark:text-slate-100">
                        {selectedColumn.datetime.detectedFormats.join(', ')}
                      </dd>
                    </div>
                  )}
                  {selectedColumn.datetime.hasMixedDateFormats && (
                    <div className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200">
                      Mixed date conventions detected. Normalize all timestamps to
                      ISO-8601 (YYYY-MM-DD) before splitting or feature engineering.
                    </div>
                  )}
                </dl>
              )}

              {/* Text stats */}
              {selectedColumn.text && (
                <div className="space-y-3 text-xs border-t border-slate-200 dark:border-slate-800 pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">
                      Character Length (min / avg / max)
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {selectedColumn.text.minLength} / {selectedColumn.text.avgLength} /{' '}
                      {selectedColumn.text.maxLength}
                    </span>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400 mb-1.5">
                      Sample Values
                    </div>
                    <ul className="space-y-1.5">
                      {selectedColumn.text.sampleValues.map((sv, idx) => (
                        <li
                          key={idx}
                          className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 break-words"
                        >
                          {sv}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
