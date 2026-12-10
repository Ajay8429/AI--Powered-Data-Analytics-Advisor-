import { X } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-w-2xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2
              id="about-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              How Data Analytics Advisor Works
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Architecture, statistical profiling methodology, and privacy guarantees
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close documentation"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <section>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              1. Local Parsing &amp; Sampling
            </h3>
            <p className="text-xs leading-relaxed">
              CSV files are parsed in the browser via PapaParse with automatic delimiter
              detection, UTF-8 BOM stripping, Windows-1252 fallback, and header
              normalization. Excel workbooks (.xlsx / .xls) are parsed locally via
              SheetJS with multi-sheet selection, merged cell handling, and blank leading
              row detection. Datasets exceeding 100,000 rows are uniformly sampled at
              100,000 rows for responsive browser execution.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              2. Deterministic Statistical Profiling
            </h3>
            <p className="text-xs leading-relaxed">
              Every column is inspected locally to infer type (continuous/discrete
              numeric, categorical, binary, boolean, datetime, text, identifier, or
              constant), normalize currency/percent/thousands-formatted numbers, flag
              mixed types and sentinel codes (-999, 9999, N/A, ?), compute quantiles,
              IQR outlier counts, skewness, excess kurtosis, class imbalance ratios, and
              a Pearson correlation matrix across up to 30 highest-variance numeric
              columns.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              3. Grounded Gemini Structured Advisory
            </h3>
            <p className="text-xs leading-relaxed">
              Only the compact statistical profile JSON (condensed automatically for
              datasets wider than 200 columns) and up to 20 sample rows are sent to the
              server-side Gemini endpoint using strict JSON schema enforcement. Gemini
              never sees your full raw file and never uses hardcoded algorithm
              templates—every objective, ranked model, statistical test, and leakage
              warning is derived from your observed column structure and statistics.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              4. Exports &amp; Memory Hygiene
            </h3>
            <p className="text-xs leading-relaxed">
              Uploaded datasets remain strictly in memory for the current session and are
              never written to localStorage or sessionStorage. Reports can be exported at
              any time as print-optimized PDF, Markdown, or structured JSON.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
