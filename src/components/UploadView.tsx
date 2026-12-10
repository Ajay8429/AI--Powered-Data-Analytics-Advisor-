import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Database,
  FileSpreadsheet,
  Lock,
  Upload,
} from 'lucide-react';
import type { ExcelWorkbookHandle } from '../lib/parsing';

interface UploadViewProps {
  isLoading: boolean;
  loadingMessage: string;
  loadingProgress: number;
  error: string | null;
  softWarning: string | null;
  pendingWorkbook: ExcelWorkbookHandle | null;
  geminiConfigured?: boolean | null;
  onFileSelected: (file: File) => void;
  onSheetSelected: (sheetName: string) => void;
  onCancelWorkbook: () => void;
  onLoadSample: () => void;
}

export function UploadView({
  isLoading,
  loadingMessage,
  loadingProgress,
  error,
  softWarning,
  pendingWorkbook,
  geminiConfigured,
  onFileSelected,
  onSheetSelected,
  onCancelWorkbook,
  onLoadSample,
}: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 max-w-2xl [text-wrap:balance]">
          AI-Powered Data Analytics Advisor
        </h1>
        <p className="mt-3 text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
          Upload any CSV or Excel spreadsheet. Your browser profiles the data locally
          with zero server upload of raw records, then Gemini translates the statistics
          into clear analytical objectives, ranked models, and manager-ready business
          insights.
        </p>
      </div>

      {/* Multi-sheet Excel selector */}
      {pendingWorkbook && !isLoading && (
        <section
          aria-label="Excel sheet selector"
          className="mb-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <FileSpreadsheet
                className="w-5 h-5 text-[#1e3a8a] dark:text-blue-400 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Select Worksheet to Profile
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pendingWorkbook.fileName} · {pendingWorkbook.sheetNames.length} sheets
                  detected
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelWorkbook}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline cursor-pointer self-start sm:self-auto"
            >
              Choose a different file
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendingWorkbook.sheetNames.map((sheetName) => (
              <button
                key={sheetName}
                type="button"
                onClick={() => onSheetSelected(sheetName)}
                className="text-left px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-[#1e3a8a] dark:hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors cursor-pointer"
              >
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {sheetName}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Click to extract and profile
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-semibold">File could not be processed</p>
            <p className="mt-0.5 text-rose-700 dark:text-rose-300">{error}</p>
          </div>
        </div>
      )}

      {/* Missing GEMINI_API_KEY setup notice */}
      {geminiConfigured === false && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold">
              Gemini API Key Setup Needed for AI Recommendations
            </p>
            <p className="mt-1">
              Local CSV and Excel profiling works immediately. To enable dynamic
              Gemini AI recommendations, open{' '}
              <strong>Settings &gt; Secrets</strong> in Google AI Studio and set the{' '}
              <code className="font-mono font-semibold">GEMINI_API_KEY</code>{' '}
              server-side secret.
            </p>
          </div>
        </div>
      )}

      {/* Soft size warning */}
      {softWarning && !error && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm">{softWarning}</p>
        </div>
      )}

      {/* Primary Upload Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative bg-white dark:bg-slate-900 border-2 border-dashed rounded-xl p-10 sm:p-12 text-center transition-colors ${
          isDragging
            ? 'border-[#1e3a8a] bg-blue-50/40 dark:bg-blue-950/20'
            : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleInputChange}
          className="sr-only"
          aria-label="Upload CSV or Excel dataset"
        />

        {isLoading ? (
          <div className="max-w-md mx-auto py-4">
            <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-[#1e3a8a] transition-all duration-200"
                style={{ width: `${Math.max(8, loadingProgress)}%` }}
              />
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {loadingMessage || 'Profiling data...'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {loadingProgress}% complete
            </p>
          </div>
        ) : (
          <>
            <div className="mx-auto w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[#1e3a8a] dark:text-blue-400 mb-4">
              <Upload className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Drag and drop your dataset here
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Supports .csv, .xlsx, and .xls files · Recommended up to 25 MB · Up to
              100,000 profiled rows
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1e3a8a] hover:bg-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Browse Files
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#6d28d9] dark:text-purple-300 bg-white dark:bg-slate-900 border border-[#6d28d9]/40 dark:border-purple-700 hover:bg-purple-50 dark:hover:bg-purple-950/30 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Database className="w-4 h-4" aria-hidden="true" />
                Load Sample Dataset (302 rows)
              </button>
            </div>
          </>
        )}
      </div>

      {/* Privacy and workflow guarantees */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-slate-200 dark:border-slate-800 pt-6">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Lock
              className="w-4 h-4 text-[#1e3a8a] dark:text-blue-400"
              aria-hidden="true"
            />
            Privacy Note
          </div>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Only a statistical summary and a few sample rows are sent to Gemini. Your
            raw file stays in browser memory.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Built for Managers &amp; Analysts
          </h3>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Plain-language statistical insights paired with practical examples across
            finance, marketing, sales, HR, and operations.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Honest, Dataset-Grounded Advice
          </h3>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Algorithms are scored strictly on structural fit to your data, never
            fabricated performance metrics.
          </p>
        </div>
      </div>
    </div>
  );
}
