import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  FileSpreadsheet,
  Moon,
  Sun,
} from 'lucide-react';
import { AboutModal } from './components/AboutModal';
import { AiInsightsView } from './components/AiInsightsView';
import { AnalysisContextBar } from './components/AnalysisContextBar';
import { DataPreviewTab } from './components/DataPreviewTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { OverviewTab } from './components/OverviewTab';
import { ProfileTab } from './components/ProfileTab';
import { QualityTab } from './components/QualityTab';
import { ReportView } from './components/ReportView';
import { Sidebar } from './components/Sidebar';
import { UploadView } from './components/UploadView';
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_OPTIONS,
  type GeminiModelId,
} from './lib/constants';
import {
  checkServerHealth,
  GeminiAnalysisError,
  requestGeminiAnalysis,
} from './lib/gemini';
import {
  buildSampleTelecomDataset,
  extractExcelSheet,
  loadExcelWorkbook,
  parseCsvFile,
  validateUploadFile,
  type ExcelWorkbookHandle,
} from './lib/parsing';
import { profileDataset } from './lib/profiling';
import type {
  AnalysisContextInput,
  DashboardSection,
  DatasetProfile,
  GeminiAnalysisResponse,
  ParsedDataset,
} from './types';

const SECTION_TITLES: Record<DashboardSection, string> = {
  overview: 'Overview',
  preview: 'Data Preview',
  profile: 'Data Profile',
  quality: 'Data Quality',
  objectives: 'AI Objectives',
  algorithms: 'Algorithms',
  statistics: 'Statistical Techniques',
  preprocessing: 'Preprocessing',
  business: 'Business Insights',
  limitations: 'Limitations',
  report: 'Report',
};

function WorkspaceApp() {
  const [darkMode, setDarkMode] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [softWarning, setSoftWarning] = useState<string | null>(null);

  const [pendingWorkbook, setPendingWorkbook] =
    useState<ExcelWorkbookHandle | null>(null);
  const [activeWorkbook, setActiveWorkbook] =
    useState<ExcelWorkbookHandle | null>(null);

  const [parsedDataset, setParsedDataset] = useState<ParsedDataset | null>(null);
  const [datasetProfile, setDatasetProfile] = useState<DatasetProfile | null>(null);

  const [selectedModel, setSelectedModel] =
    useState<GeminiModelId>(DEFAULT_GEMINI_MODEL);
  const [analysisContext, setAnalysisContext] = useState<AnalysisContextInput>({
    businessGoal: '',
    preferredTargetColumn: '',
    focusObjectiveTitle: '',
  });
  const [aiAnalysis, setAiAnalysis] = useState<GeminiAnalysisResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisErrorCode, setAnalysisErrorCode] = useState<string | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  const [aboutOpen, setAboutOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void checkServerHealth().then((status) => {
      setGeminiConfigured(status.geminiConfigured);
    });
  }, []);

  const cancelInFlightAnalysis = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cancelInFlightAnalysis();
  }, [cancelInFlightAnalysis]);

  const resetAllWorkspaceState = useCallback(() => {
    cancelInFlightAnalysis();
    setParsedDataset(null);
    setDatasetProfile(null);
    setPendingWorkbook(null);
    setActiveWorkbook(null);
    setAiAnalysis(null);
    setIsAnalyzing(false);
    setAnalysisError(null);
    setAnalysisErrorCode(null);
    setUploadError(null);
    setSoftWarning(null);
    setAnalysisContext({
      businessGoal: '',
      preferredTargetColumn: '',
      focusObjectiveTitle: '',
    });
    setActiveSection('overview');
    setMobileSidebarOpen(false);
  }, [cancelInFlightAnalysis]);

  const executeGeminiAnalysis = useCallback(
    async (
      profile: DatasetProfile,
      model: GeminiModelId,
      context: AnalysisContextInput,
    ) => {
      cancelInFlightAnalysis();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsAnalyzing(true);
      setAnalysisError(null);
      setAnalysisErrorCode(null);

      try {
        const result = await requestGeminiAnalysis({
          profile,
          model,
          context,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setAiAnalysis(result);
          setGeminiConfigured(true);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const message =
          err instanceof GeminiAnalysisError
            ? err.info.message
            : err instanceof Error
              ? err.message
              : 'An unexpected error occurred while consulting Gemini.';
        const code = err instanceof GeminiAnalysisError ? err.info.code : 'UNKNOWN';
        if (code === 'AUTH_ERROR') {
          setGeminiConfigured(false);
        }
        setAnalysisErrorCode(code);
        setAnalysisError(message);
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsAnalyzing(false);
        }
      }
    },
    [cancelInFlightAnalysis],
  );

  const finalizeParsedDataset = useCallback(
    async (parsed: ParsedDataset) => {
      try {
        setIsLoadingFile(true);
        setLoadingProgress(5);
        setLoadingMessage('Profiling data...');

        const profile = await profileDataset(parsed, (pct, msg) => {
          setLoadingProgress(pct);
          setLoadingMessage(msg);
        });

        setParsedDataset(parsed);
        setDatasetProfile(profile);
        setAiAnalysis(null);
        setAnalysisError(null);
        setAnalysisContext({
          businessGoal: '',
          preferredTargetColumn: '',
          focusObjectiveTitle: '',
        });
        setActiveSection('overview');

        if (profile.profiledRows > 0) {
          void executeGeminiAnalysis(profile, selectedModel, {
            businessGoal: '',
            preferredTargetColumn: '',
            focusObjectiveTitle: '',
          });
        }
      } catch (err) {
        setUploadError(
          err instanceof Error
            ? err.message
            : 'Failed to profile the parsed dataset.',
        );
      } finally {
        setIsLoadingFile(false);
        setLoadingProgress(0);
        setLoadingMessage('');
      }
    },
    [executeGeminiAnalysis, selectedModel],
  );

  const handleFileSelected = async (file: File) => {
    setUploadError(null);
    setSoftWarning(null);
    setPendingWorkbook(null);

    const validation = validateUploadFile(file);
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid file.');
      return;
    }
    if (validation.softSizeWarning) {
      setSoftWarning(validation.softSizeWarning);
    }

    try {
      setIsLoadingFile(true);
      setLoadingProgress(15);
      setLoadingMessage(`Reading ${file.name}...`);

      if (validation.extension === '.csv') {
        setActiveWorkbook(null);
        const parsed = await parseCsvFile(file);
        await finalizeParsedDataset(parsed);
      } else {
        const handle = await loadExcelWorkbook(file);
        setActiveWorkbook(handle);
        if (handle.sheetNames.length > 1) {
          setPendingWorkbook(handle);
          setIsLoadingFile(false);
          setLoadingProgress(0);
          setLoadingMessage('');
        } else {
          const parsed = extractExcelSheet(handle, handle.sheetNames[0]);
          await finalizeParsedDataset(parsed);
        }
      }
    } catch (err) {
      setIsLoadingFile(false);
      setLoadingProgress(0);
      setLoadingMessage('');
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Unable to parse file. Please confirm the file is a valid CSV or Excel workbook.',
      );
    }
  };

  const handleSheetSelected = async (sheetName: string) => {
    const workbookSource = pendingWorkbook ?? activeWorkbook;
    if (!workbookSource) return;

    setUploadError(null);
    try {
      setIsLoadingFile(true);
      setLoadingProgress(15);
      setLoadingMessage(`Extracting sheet "${sheetName}"...`);
      const parsed = extractExcelSheet(workbookSource, sheetName);
      setPendingWorkbook(null);
      await finalizeParsedDataset(parsed);
    } catch (err) {
      setIsLoadingFile(false);
      setLoadingProgress(0);
      setLoadingMessage('');
      setUploadError(
        err instanceof Error
          ? err.message
          : `Failed to read worksheet "${sheetName}".`,
      );
    }
  };

  const handleLoadSample = async () => {
    setUploadError(null);
    setSoftWarning(null);
    setPendingWorkbook(null);
    setActiveWorkbook(null);
    const sample = buildSampleTelecomDataset();
    await finalizeParsedDataset(sample);
  };

  const handlePrimaryHeaderAction = () => {
    if (datasetProfile) {
      resetAllWorkspaceState();
    } else {
      void handleLoadSample();
    }
  };

  const handleRunAnalysisWithContext = async (
    overrideContext?: AnalysisContextInput,
  ) => {
    if (!datasetProfile) return;
    const health = await checkServerHealth();
    setGeminiConfigured(health.geminiConfigured);
    if (!health.geminiConfigured) {
      setAnalysisErrorCode('AUTH_ERROR');
      setAnalysisError(
        'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate AI insights.',
      );
      return;
    }
    const ctx = overrideContext ?? analysisContext;
    void executeGeminiAnalysis(datasetProfile, selectedModel, ctx);
  };

  const handleFocusObjective = (
    objectiveTitle: string,
    targetColumn: string | null,
  ) => {
    const nextCtx: AnalysisContextInput = {
      ...analysisContext,
      focusObjectiveTitle: objectiveTitle,
      preferredTargetColumn: targetColumn ?? '',
    };
    setAnalysisContext(nextCtx);
    handleRunAnalysisWithContext(nextCtx);
  };

  const isAiSection =
    activeSection === 'objectives' ||
    activeSection === 'algorithms' ||
    activeSection === 'statistics' ||
    activeSection === 'preprocessing' ||
    activeSection === 'business' ||
    activeSection === 'limitations';

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header
        hasDataset={Boolean(datasetProfile)}
        activeSectionLabel={SECTION_TITLES[activeSection]}
        onToggleMobileMenu={() => setMobileSidebarOpen((o) => !o)}
        onBrandClick={() => {
          if (datasetProfile) setActiveSection('overview');
        }}
        onPrimaryAction={handlePrimaryHeaderAction}
      />

      {/* Utility Toolbar */}
      <div className="no-print border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
        <div className="px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            {datasetProfile ? (
              <>
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[240px]">
                  {datasetProfile.fileName}
                </span>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {datasetProfile.totalRows.toLocaleString()} rows ×{' '}
                  {datasetProfile.totalColumns} cols ·{' '}
                  {(datasetProfile.fileSizeBytes / 1024).toFixed(1)} KB
                </span>
                {activeWorkbook && activeWorkbook.sheetNames.length > 1 && (
                  <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                    <select
                      aria-label="Switch Excel worksheet"
                      value={parsedDataset?.activeSheet ?? ''}
                      onChange={(e) => void handleSheetSelected(e.target.value)}
                      className="px-2 py-1 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-slate-900 dark:text-slate-100"
                    >
                      {activeWorkbook.sheetNames.map((s) => (
                        <option key={s} value={s}>
                          Sheet: {s}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">
                Upload a CSV or Excel workbook to begin local profiling and Gemini
                advisory
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="hidden sm:inline">Model:</span>
              <select
                aria-label="Select Gemini model"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value as GeminiModelId)}
                className="px-2.5 py-1 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100"
              >
                {GEMINI_MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  Dark
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              About
            </button>
          </div>
        </div>
      </div>

      {/* Main Layout: Upload OR Sidebar + Content */}
      {!datasetProfile || !parsedDataset ? (
        <main className="flex-1 w-full">
          <UploadView
            isLoading={isLoadingFile}
            loadingMessage={loadingMessage}
            loadingProgress={loadingProgress}
            error={uploadError}
            softWarning={softWarning}
            pendingWorkbook={pendingWorkbook}
            geminiConfigured={geminiConfigured}
            onFileSelected={(f) => void handleFileSelected(f)}
            onSheetSelected={(s) => void handleSheetSelected(s)}
            onCancelWorkbook={() => setPendingWorkbook(null)}
            onLoadSample={() => void handleLoadSample()}
          />
        </main>
      ) : (
        <div className="flex-1 flex min-h-0">
          <Sidebar
            activeSection={activeSection}
            profile={datasetProfile}
            hasAnalysis={Boolean(aiAnalysis)}
            isAnalyzing={isAnalyzing}
            mobileOpen={mobileSidebarOpen}
            onSelectSection={setActiveSection}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />

          <main className="flex-1 min-w-0 bg-slate-50/50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8 overflow-y-auto">
            <div className="max-w-6xl mx-auto space-y-6">
              {/* Context panel available across AI sections */}
              {isAiSection && (
                <AnalysisContextBar
                  columns={datasetProfile.columns}
                  objectives={aiAnalysis?.analyticalObjectives}
                  context={analysisContext}
                  selectedModel={selectedModel}
                  isAnalyzing={isAnalyzing}
                  hasAnalysis={Boolean(aiAnalysis)}
                  onChangeContext={setAnalysisContext}
                  onChangeModel={setSelectedModel}
                  onRunAnalysis={() => handleRunAnalysisWithContext()}
                />
              )}

              {activeSection === 'overview' && (
                <OverviewTab
                  profile={datasetProfile}
                  analysis={aiAnalysis}
                  isAnalyzing={isAnalyzing}
                  warnings={parsedDataset.warnings}
                  onNavigateSection={(sec) => setActiveSection(sec)}
                />
              )}

              {activeSection === 'preview' && (
                <DataPreviewTab
                  headers={parsedDataset.headers}
                  rows={parsedDataset.rows}
                  columns={datasetProfile.columns}
                />
              )}

              {activeSection === 'profile' && (
                <ProfileTab
                  profile={datasetProfile}
                  warnings={parsedDataset.warnings}
                />
              )}

              {activeSection === 'quality' && (
                <QualityTab
                  issues={datasetProfile.qualityIssues}
                  breakdown={datasetProfile.qualityScoreBreakdown}
                />
              )}

              {isAiSection && (
                <AiInsightsView
                  section={activeSection}
                  analysis={aiAnalysis}
                  isAnalyzing={isAnalyzing}
                  error={analysisError}
                  errorCode={analysisErrorCode}
                  geminiConfigured={geminiConfigured}
                  onRetry={() => void handleRunAnalysisWithContext()}
                  onFocusObjective={handleFocusObjective}
                />
              )}

              {activeSection === 'report' && (
                <ReportView profile={datasetProfile} analysis={aiAnalysis} />
              )}
            </div>
          </main>
        </div>
      )}

      <footer className="no-print border-t border-slate-200 dark:border-slate-800 py-3.5 px-6 text-center text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-950">
        Only a statistical summary and up to 20 sample rows are sent to Gemini · Full
        datasets remain strictly in browser memory
      </footer>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
