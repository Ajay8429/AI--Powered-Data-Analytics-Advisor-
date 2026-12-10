import { WIDE_DATASET_COLUMN_CAP, type GeminiModelId } from './constants';
import { validateGeminiAnalysisResponse } from './schema';
import type {
  AnalysisContextInput,
  DatasetProfile,
  GeminiAnalysisResponse,
} from '../types';

export interface GeminiErrorInfo {
  message: string;
  code:
    | 'RATE_LIMIT'
    | 'SERVICE_UNAVAILABLE'
    | 'AUTH_ERROR'
    | 'SAFETY_BLOCK'
    | 'NETWORK'
    | 'INVALID_RESPONSE'
    | 'UNKNOWN';
  retryable: boolean;
}

export class GeminiAnalysisError extends Error {
  readonly info: GeminiErrorInfo;

  constructor(info: GeminiErrorInfo) {
    super(info.message);
    this.name = 'GeminiAnalysisError';
    this.info = info;
  }
}

/**
 * Builds a compact payload suitable for Gemini without ever transmitting full raw datasets.
 * Automatically condenses wide datasets (>200 columns) to stay token-efficient.
 */
export function buildCompactProfilePayload(profile: DatasetProfile): Record<string, unknown> {
  const isWide = profile.totalColumns > WIDE_DATASET_COLUMN_CAP;

  const serializedColumns = profile.columns.map((col) => {
    if (isWide) {
      return {
        name: col.name,
        type: col.inferredType,
        missingPct: col.missingPct,
        uniqueCount: col.uniqueCount,
        isMixed: col.isMixedType,
        mean: col.numeric?.mean,
        std: col.numeric?.std,
        topValue: col.categorical?.topValues[0]?.value,
      };
    }

    return {
      name: col.name,
      inferredType: col.inferredType,
      isMixedType: col.isMixedType,
      mixedTypeDetails: col.mixedTypeDetails,
      missingCount: col.missingCount,
      missingPct: col.missingPct,
      uniqueCount: col.uniqueCount,
      uniquePct: col.uniquePct,
      sentinelCount: col.sentinelCount,
      sampleValues: col.sampleValues,
      numeric: col.numeric
        ? {
            min: col.numeric.min,
            max: col.numeric.max,
            mean: col.numeric.mean,
            median: col.numeric.median,
            std: col.numeric.std,
            q1: col.numeric.q1,
            q3: col.numeric.q3,
            iqr: col.numeric.iqr,
            skewness: col.numeric.skewness,
            kurtosis: col.numeric.kurtosis,
            outlierCount: col.numeric.outlierCount,
            zeroCount: col.numeric.zeroCount,
            negativeCount: col.numeric.negativeCount,
          }
        : undefined,
      categorical: col.categorical
        ? {
            cardinality: col.categorical.cardinality,
            classImbalanceRatio: col.categorical.classImbalanceRatio,
            hasInconsistentCasing: col.categorical.hasInconsistentCasing,
            hasWhitespaceIssues: col.categorical.hasWhitespaceIssues,
            topValues: col.categorical.topValues,
          }
        : undefined,
      datetime: col.datetime,
      text: col.text
        ? {
            avgLength: col.text.avgLength,
            minLength: col.text.minLength,
            maxLength: col.text.maxLength,
          }
        : undefined,
    };
  });

  // For wide datasets, trim sample rows to the first 40 columns so prompt stays focused
  const sampleRows = isWide
    ? profile.sampleRows.map((row) => {
        const subset: Record<string, unknown> = {};
        for (const col of profile.columns.slice(0, 40)) {
          subset[col.name] = row[col.name];
        }
        return subset;
      })
    : profile.sampleRows;

  return {
    datasetOverview: {
      fileName: profile.fileName,
      totalRows: profile.totalRows,
      profiledRows: profile.profiledRows,
      isSampled: profile.isSampled,
      totalColumns: profile.totalColumns,
      isCondensedWideDataset: isWide,
      duplicateRowCount: profile.duplicateRowCount,
      duplicateRowPct: profile.duplicateRowPct,
      totalMissingCells: profile.totalMissingCells,
      totalMissingPct: profile.totalMissingPct,
      localQualityScore: profile.localQualityScore,
      typeCounts: profile.typeCounts,
    },
    columns: serializedColumns,
    highCorrelations: profile.correlations.highPairs,
    qualityIssues: profile.qualityIssues.map((q) => ({
      title: q.title,
      severity: q.severity,
      category: q.category,
      affectedColumns: q.affectedColumns,
      metric: q.metric,
      description: q.description,
    })),
    sampleRows,
  };
}

export interface ServerHealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
}

export async function checkServerHealth(): Promise<ServerHealthStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return { ok: false, geminiConfigured: false };
    }
    const data = (await res.json()) as Partial<ServerHealthStatus>;
    return {
      ok: Boolean(data.ok),
      geminiConfigured: Boolean(data.geminiConfigured),
    };
  } catch {
    return { ok: false, geminiConfigured: false };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function requestGeminiAnalysis(params: {
  profile: DatasetProfile;
  model: GeminiModelId;
  context: AnalysisContextInput;
  signal?: AbortSignal;
}): Promise<GeminiAnalysisResponse> {
  const { profile, model, context, signal } = params;
  const compactProfile = buildCompactProfilePayload(profile);

  const maxAttempts = 3; // initial + up to 2 retries with exponential backoff
  let lastError: GeminiAnalysisError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          model,
          profile: compactProfile,
          context,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { analysis?: unknown; error?: string; code?: GeminiErrorInfo['code'] }
        | null;

      if (!response.ok) {
        const code = payload?.code ?? mapHttpStatusToCode(response.status);
        const err = new GeminiAnalysisError({
          code,
          retryable: code === 'SERVICE_UNAVAILABLE' || code === 'INVALID_RESPONSE',
          message:
            payload?.error ||
            `Analysis request failed with HTTP ${response.status}.`,
        });
        throw err;
      }

      const validated = validateGeminiAnalysisResponse(payload?.analysis);
      if (!validated.valid) {
        throw new GeminiAnalysisError({
          code: 'INVALID_RESPONSE',
          retryable: true,
          message: `Gemini returned an unexpected structure (${validated.reason}).`,
        });
      }

      return validated.data;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      if (err instanceof GeminiAnalysisError) {
        throw err;
      }

      const networkErr = new GeminiAnalysisError({
        code: 'NETWORK',
        retryable: true,
        message:
          err instanceof Error && err.message
            ? `Network connection error: ${err.message}`
            : 'Unable to reach the analytics server. Please check your connection and try again.',
      });

      if (attempt < maxAttempts) {
        lastError = networkErr;
        await sleep(800 * Math.pow(2, attempt - 1));
        continue;
      }
      throw networkErr;
    }
  }

  throw (
    lastError ??
    new GeminiAnalysisError({
      code: 'UNKNOWN',
      retryable: true,
      message: 'Analysis failed after multiple attempts.',
    })
  );
}

function mapHttpStatusToCode(status: number): GeminiErrorInfo['code'] {
  if (status === 429) return 'RATE_LIMIT';
  if (status === 503 || status === 502 || status === 504) return 'SERVICE_UNAVAILABLE';
  if (status === 401 || status === 403 || status === 400) return 'AUTH_ERROR';
  if (status === 422) return 'SAFETY_BLOCK';
  return 'UNKNOWN';
}
