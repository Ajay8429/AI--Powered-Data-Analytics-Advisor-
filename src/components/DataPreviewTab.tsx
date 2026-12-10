import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { PREVIEW_DEFAULT_PAGE_SIZE, PREVIEW_ROW_LIMIT } from '../lib/constants';
import type { ColumnProfile, DataRow } from '../types';

interface DataPreviewTabProps {
  headers: string[];
  rows: DataRow[];
  columns: ColumnProfile[];
}

export function DataPreviewTab({ headers, rows, columns }: DataPreviewTabProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PREVIEW_DEFAULT_PAGE_SIZE);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setPage(1);
    setSearchTerm('');
  }, [rows, headers]);

  const previewRows = useMemo(() => rows.slice(0, PREVIEW_ROW_LIMIT), [rows]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return previewRows;
    return previewRows.filter((row) =>
      headers.some((h) => {
        const val = row[h];
        return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
      }),
    );
  }, [previewRows, headers, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const typeMap = useMemo(() => {
    const map = new Map<string, ColumnProfile>();
    for (const col of columns) map.set(col.name, col);
    return map;
  }, [columns]);

  if (rows.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
          No data rows to preview
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          This file contains {headers.length} column header(s) and 0 records.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          Showing {(safePage - 1) * pageSize + 1}–
          {Math.min(safePage * pageSize, filteredRows.length)} of {filteredRows.length}{' '}
          preview rows (max {PREVIEW_ROW_LIMIT} loaded) · {headers.length} columns
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
            <span>Rows/page:</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-slate-900 dark:text-slate-100"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
          <div className="relative w-full sm:w-56">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Filter preview rows..."
              aria-label="Filter preview rows"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-3 py-2.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800 w-12 text-right">
                #
              </th>
              {headers.map((header) => {
                const prof = typeMap.get(header);
                return (
                  <th
                    key={header}
                    className="px-3 py-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap border-r border-slate-200 dark:border-slate-800 last:border-r-0 min-w-[140px]"
                  >
                    <div className="truncate max-w-[220px]" title={header}>
                      {header}
                    </div>
                    {prof && (
                      <div className="text-[11px] font-normal text-[#1e3a8a] dark:text-blue-400 mt-0.5">
                        {prof.inferredType}
                        {prof.isMixedType ? ' · mixed' : ''}
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {pageRows.map((row, idx) => {
              const absoluteRow = (safePage - 1) * pageSize + idx + 1;
              return (
                <tr
                  key={absoluteRow}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-400 dark:text-slate-500 border-r border-slate-200 dark:border-slate-800 text-right tabular-nums">
                    {absoluteRow}
                  </td>
                  {headers.map((header) => {
                    const val = row[header];
                    const isNull = val === null || val === undefined || val === '';
                    const prof = typeMap.get(header);
                    const isNum =
                      prof?.inferredType === 'numeric-continuous' ||
                      prof?.inferredType === 'numeric-discrete';
                    return (
                      <td
                        key={header}
                        className={`px-3 py-2 border-r border-slate-100 dark:border-slate-800/70 last:border-r-0 whitespace-nowrap max-w-[240px] truncate ${
                          isNum ? 'text-right font-mono tabular-nums' : 'text-left'
                        } ${
                          isNull
                            ? 'text-slate-400 dark:text-slate-600 italic'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                        title={isNull ? 'NULL' : String(val)}
                      >
                        {isNull ? 'null' : String(val)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination footer */}
      <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
        <span className="tabular-nums">
          Page {safePage} of {totalPages}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Prev
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
