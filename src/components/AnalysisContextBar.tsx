import { Play, RefreshCw } from 'lucide-react';
import { GEMINI_MODEL_OPTIONS, type GeminiModelId } from '../lib/constants';
import type {
  AnalysisContextInput,
  ColumnProfile,
  GeminiAnalyticalObjective,
} from '../types';

interface AnalysisContextBarProps {
  columns: ColumnProfile[];
  objectives?: GeminiAnalyticalObjective[];
  context: AnalysisContextInput;
  selectedModel: GeminiModelId;
  isAnalyzing: boolean;
  hasAnalysis: boolean;
  onChangeContext: (next: AnalysisContextInput) => void;
  onChangeModel: (model: GeminiModelId) => void;
  onRunAnalysis: () => void;
}

export function AnalysisContextBar({
  columns,
  objectives,
  context,
  selectedModel,
  isAnalyzing,
  hasAnalysis,
  onChangeContext,
  onChangeModel,
  onRunAnalysis,
}: AnalysisContextBarProps) {
  return (
    <section
      aria-label="Analysis parameters and model selection"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-4">
          <label
            htmlFor="business-goal-input"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            What do you want to achieve? (Optional context)
          </label>
          <input
            id="business-goal-input"
            type="text"
            value={context.businessGoal}
            onChange={(e) =>
              onChangeContext({ ...context, businessGoal: e.target.value })
            }
            placeholder="e.g., Reduce 90-day churn or forecast weekly demand..."
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6d28d9]"
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="target-column-select"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Target Column (Optional)
          </label>
          <select
            id="target-column-select"
            value={context.preferredTargetColumn}
            onChange={(e) =>
              onChangeContext({
                ...context,
                preferredTargetColumn: e.target.value,
              })
            }
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6d28d9]"
          >
            <option value="">Auto-detect best targets</option>
            {columns.map((col) => (
              <option key={col.name} value={col.name}>
                {col.name} ({col.inferredType})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="focus-objective-select"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Objective Focus
          </label>
          <select
            id="focus-objective-select"
            value={context.focusObjectiveTitle}
            onChange={(e) =>
              onChangeContext({
                ...context,
                focusObjectiveTitle: e.target.value,
              })
            }
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6d28d9]"
          >
            <option value="">Broad exploration</option>
            {(objectives ?? []).map((obj) => (
              <option key={obj.id} value={obj.title}>
                {obj.title}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3 flex flex-wrap sm:flex-nowrap items-end gap-2">
          <div className="flex-1 min-w-[140px]">
            <label
              htmlFor="gemini-model-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Model
            </label>
            <select
              id="gemini-model-select"
              value={selectedModel}
              onChange={(e) => onChangeModel(e.target.value as GeminiModelId)}
              className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6d28d9]"
            >
              {GEMINI_MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onRunAnalysis}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#6d28d9] hover:bg-purple-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0 h-[34px]"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Consulting Gemini...
              </>
            ) : hasAnalysis ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Re-run Analysis
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Run AI Analysis
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
