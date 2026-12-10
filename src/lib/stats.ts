import {
  CORRELATION_COLUMN_CAP,
  HIGH_CORRELATION_THRESHOLD,
  OUTLIER_IQR_MULTIPLIER,
  SENTINEL_NUMBERS,
  SENTINEL_STRINGS,
} from './constants';
import type {
  CorrelationMatrixData,
  CorrelationPair,
  HistogramBin,
  NumericStats,
} from '../types';

/**
 * Checks whether a raw cell value represents a missing/empty or sentinel token.
 */
export function isMissingRaw(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val) || !Number.isFinite(val);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length === 0;
  }
  return false;
}

export function isSentinelValue(val: unknown): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === 'number') {
    return SENTINEL_NUMBERS.has(val);
  }
  if (typeof val === 'string') {
    const lowered = val.trim().toLowerCase();
    if (SENTINEL_STRINGS.has(lowered)) return true;
    const num = Number(lowered);
    if (!Number.isNaN(num) && SENTINEL_NUMBERS.has(num)) return true;
  }
  return false;
}

/**
 * Attempts to parse numbers stored as strings, including currency symbols,
 * percentage signs, parentheses negatives, and thousands separators.
 */
export function parseNumericValue(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'boolean') return null;
  if (typeof val !== 'string') return null;

  const raw = val.trim();
  if (!raw || SENTINEL_STRINGS.has(raw.toLowerCase())) return null;

  // Handle accounting negatives like ($1,234.50)
  let working = raw;
  let isNegativeParen = false;
  if (working.startsWith('(') && working.endsWith(')')) {
    isNegativeParen = true;
    working = working.slice(1, -1).trim();
  }

  // Strip currency symbols, % sign, and spaces
  working = working.replace(/[$€£¥₹%+\s]/g, '');
  if (!working) return null;

  // Handle thousands separators vs decimal comma:
  // If pattern matches 1,234,567(.89), strip commas.
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(working)) {
    working = working.replace(/,/g, '');
  } else if (/^-?\d+,\d{1,2}$/.test(working) && !working.includes('.')) {
    // European decimal comma like 12,34
    working = working.replace(',', '.');
  } else {
    working = working.replace(/,/g, '');
  }

  if (!/^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(working)) {
    return null;
  }

  const parsed = Number(working);
  if (!Number.isFinite(parsed)) return null;
  return isNegativeParen ? -Math.abs(parsed) : parsed;
}

/**
 * Attempts to parse boolean-like values.
 */
export function parseBooleanLike(val: unknown): boolean | null {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    if (s === 'true' || s === 'yes' || s === 'y') return true;
    if (s === 'false' || s === 'no' || s === 'n') return false;
  }
  return null;
}

/**
 * Attempts to parse dates in ISO, DD/MM/YYYY, MM/DD/YYYY, YYYY/MM/DD,
 * or timestamp string formats, returning epoch milliseconds or null.
 */
export function parseDateValue(
  val: unknown,
  preferredOrder: 'DMY' | 'MDY' = 'MDY',
): number | null {
  if (val instanceof Date) {
    const ms = val.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof val !== 'string') return null;

  const s = val.trim();
  if (s.length < 6 || s.length > 40) return null;
  // Reject plain numbers like "2023" or "123456"
  if (/^-?\d+(\.\d+)?$/.test(s)) return null;

  // ISO 8601: YYYY-MM-DD or YYYY/MM/DD with optional time
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (year >= 1900 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const hh = isoMatch[4] ? Number(isoMatch[4]) : 0;
      const mm = isoMatch[5] ? Number(isoMatch[5]) : 0;
      const ss = isoMatch[6] ? Number(isoMatch[6]) : 0;
      const dt = Date.UTC(year, month - 1, day, hh, mm, ss);
      if (Number.isFinite(dt)) return dt;
    }
  }

  // Slash or dash separated D/M/Y or M/D/Y: XX/XX/YYYY or XX-XX-YYYY
  const dmyOrMdy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (dmyOrMdy) {
    const a = Number(dmyOrMdy[1]);
    const b = Number(dmyOrMdy[2]);
    const year = Number(dmyOrMdy[3]);
    if (year >= 1900 && year <= 2100) {
      let month: number;
      let day: number;
      if (a > 12 && b <= 12) {
        day = a;
        month = b;
      } else if (b > 12 && a <= 12) {
        month = a;
        day = b;
      } else if (preferredOrder === 'DMY') {
        day = a;
        month = b;
      } else {
        month = a;
        day = b;
      }
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const hh = dmyOrMdy[4] ? Number(dmyOrMdy[4]) : 0;
        const mm = dmyOrMdy[5] ? Number(dmyOrMdy[5]) : 0;
        const ss = dmyOrMdy[6] ? Number(dmyOrMdy[6]) : 0;
        const dt = Date.UTC(year, month - 1, day, hh, mm, ss);
        if (Number.isFinite(dt)) return dt;
      }
    }
  }

  // Fallback for textual month dates like "Jan 15, 2024" or "15-Jan-2024"
  if (/[a-zA-Z]{3}/.test(s)) {
    const ms = Date.parse(s);
    if (Number.isFinite(ms)) {
      const yr = new Date(ms).getUTCFullYear();
      if (yr >= 1900 && yr <= 2100) return ms;
    }
  }

  return null;
}

export function detectDateOrder(samples: unknown[]): 'DMY' | 'MDY' {
  for (const val of samples) {
    if (typeof val !== 'string') continue;
    const match = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(val.trim());
    if (!match) continue;
    const a = Number(match[1]);
    const b = Number(match[2]);
    if (a > 12 && b <= 12) return 'DMY';
    if (b > 12 && a <= 12) return 'MDY';
  }
  return 'MDY';
}

export function classifyDateFormatPattern(val: unknown): string | null {
  if (val instanceof Date) return 'Excel/Date Object';
  if (typeof val !== 'string') return null;
  const s = val.trim();
  if (!s || /^-?\d+(\.\d+)?$/.test(s)) return null;

  if (/^\d{4}-\d{1,2}-\d{1,2}(?:[T\s].*)?$/.test(s)) return 'ISO (YYYY-MM-DD)';
  if (/^\d{4}\/\d{1,2}\/\d{1,2}(?:\s.*)?$/.test(s)) return 'Slash (YYYY/MM/DD)';
  const slashDmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s.*)?$/.exec(s);
  if (slashDmy) {
    const a = Number(slashDmy[1]);
    const b = Number(slashDmy[2]);
    if (a > 12) return 'Slash (DD/MM/YYYY)';
    if (b > 12) return 'Slash (MM/DD/YYYY)';
    return 'Slash (D/M/YYYY)';
  }
  const dashDmy = /^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s.*)?$/.exec(s);
  if (dashDmy) {
    const a = Number(dashDmy[1]);
    const b = Number(dashDmy[2]);
    if (a > 12) return 'Dash (DD-MM-YYYY)';
    if (b > 12) return 'Dash (MM-DD-YYYY)';
    return 'Dash (D-M-YYYY)';
  }
  if (/[a-zA-Z]{3}/.test(s) && Number.isFinite(Date.parse(s))) {
    return 'Textual Month';
  }
  return null;
}

export function computeQuantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function buildHistogram(sorted: number[], binCount = 12): HistogramBin[] {
  if (sorted.length === 0) return [];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (min === max) {
    return [
      {
        label: formatCompactNum(min),
        min,
        max,
        count: sorted.length,
      },
    ];
  }

  const effectiveBins = Math.min(binCount, Math.max(4, Math.ceil(Math.sqrt(sorted.length))));
  const width = (max - min) / effectiveBins;
  const bins: HistogramBin[] = Array.from({ length: effectiveBins }, (_, i) => {
    const bMin = min + i * width;
    const bMax = i === effectiveBins - 1 ? max : min + (i + 1) * width;
    return {
      label: `${formatCompactNum(bMin)}–${formatCompactNum(bMax)}`,
      min: bMin,
      max: bMax,
      count: 0,
    };
  });

  for (const v of sorted) {
    let idx = Math.floor((v - min) / width);
    if (idx >= effectiveBins) idx = effectiveBins - 1;
    if (idx < 0) idx = 0;
    bins[idx].count++;
  }

  return bins;
}

export function computeNumericStats(values: number[]): NumericStats {
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];

  let sum = 0;
  let zeroCount = 0;
  let negativeCount = 0;
  for (let i = 0; i < n; i++) {
    const v = values[i];
    sum += v;
    if (v === 0) zeroCount++;
    if (v < 0) negativeCount++;
  }
  const mean = sum / n;

  const median = computeQuantile(sorted, 0.5);
  const q1 = computeQuantile(sorted, 0.25);
  const q3 = computeQuantile(sorted, 0.75);
  const iqr = q3 - q1;

  let m2 = 0;
  let m3 = 0;
  let m4 = 0;
  for (let i = 0; i < n; i++) {
    const d = values[i] - mean;
    const d2 = d * d;
    m2 += d2;
    m3 += d2 * d;
    m4 += d2 * d2;
  }

  const variance = n > 1 ? m2 / (n - 1) : 0;
  const std = Math.sqrt(variance);

  // Population moments for skewness & excess kurtosis
  const popVar = m2 / n;
  const popStd = Math.sqrt(popVar);
  const skewness = popStd > 1e-12 && n >= 3 ? m3 / n / Math.pow(popStd, 3) : 0;
  const kurtosis = popStd > 1e-12 && n >= 4 ? m4 / n / Math.pow(popStd, 4) - 3 : 0;

  const lowerFence = q1 - OUTLIER_IQR_MULTIPLIER * iqr;
  const upperFence = q3 + OUTLIER_IQR_MULTIPLIER * iqr;
  let outlierCount = 0;
  if (iqr > 0) {
    for (let i = 0; i < n; i++) {
      if (values[i] < lowerFence || values[i] > upperFence) {
        outlierCount++;
      }
    }
  }

  return {
    min,
    max,
    mean: roundStat(mean),
    median: roundStat(median),
    std: roundStat(std),
    q1: roundStat(q1),
    q3: roundStat(q3),
    iqr: roundStat(iqr),
    skewness: roundStat(skewness),
    kurtosis: roundStat(kurtosis),
    outlierCount,
    zeroCount,
    negativeCount,
    histogram: buildHistogram(sorted, 12),
  };
}

/**
 * Computes Pearson correlation matrix on up to CORRELATION_COLUMN_CAP highest-variance
 * numeric columns.
 */
export function computeCorrelationMatrix(
  numericColumns: Array<{ name: string; variance: number; series: Array<number | null> }>,
): CorrelationMatrixData {
  if (numericColumns.length < 2) {
    return {
      columns: numericColumns.map((c) => c.name),
      matrix: numericColumns.length === 1 ? [[1]] : [],
      highPairs: [],
    };
  }

  // Select top columns by variance if over cap
  const selected = [...numericColumns]
    .sort((a, b) => b.variance - a.variance)
    .slice(0, CORRELATION_COLUMN_CAP);

  const k = selected.length;
  const matrix: number[][] = Array.from({ length: k }, () => Array(k).fill(0));
  const highPairs: CorrelationPair[] = [];

  for (let i = 0; i < k; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < k; j++) {
      const sA = selected[i].series;
      const sB = selected[j].series;
      const len = Math.min(sA.length, sB.length);

      let n = 0;
      let sumA = 0;
      let sumB = 0;
      for (let r = 0; r < len; r++) {
        const a = sA[r];
        const b = sB[r];
        if (a !== null && b !== null) {
          n++;
          sumA += a;
          sumB += b;
        }
      }

      let corr = 0;
      if (n >= 3) {
        const meanA = sumA / n;
        const meanB = sumB / n;
        let num = 0;
        let denA = 0;
        let denB = 0;
        for (let r = 0; r < len; r++) {
          const a = sA[r];
          const b = sB[r];
          if (a !== null && b !== null) {
            const da = a - meanA;
            const db = b - meanB;
            num += da * db;
            denA += da * da;
            denB += db * db;
          }
        }
        const denom = Math.sqrt(denA * denB);
        if (denom > 1e-12) {
          corr = Math.max(-1, Math.min(1, num / denom));
        }
      }

      const rounded = Math.round(corr * 1000) / 1000;
      matrix[i][j] = rounded;
      matrix[j][i] = rounded;

      if (Math.abs(rounded) >= HIGH_CORRELATION_THRESHOLD) {
        highPairs.push({
          colA: selected[i].name,
          colB: selected[j].name,
          r: rounded,
        });
      }
    }
  }

  highPairs.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

  return {
    columns: selected.map((c) => c.name),
    matrix,
    highPairs,
  };
}

export function inferDatetimeFrequency(sortedTimestampsMs: number[]): string {
  if (sortedTimestampsMs.length < 2) return 'Single timestamp';
  const diffs: number[] = [];
  for (let i = 1; i < sortedTimestampsMs.length; i++) {
    const diff = sortedTimestampsMs[i] - sortedTimestampsMs[i - 1];
    if (diff > 0) diffs.push(diff);
  }
  if (diffs.length === 0) return 'Duplicate timestamps';
  diffs.sort((a, b) => a - b);
  const medianDiffHours = diffs[Math.floor(diffs.length / 2)] / (1000 * 60 * 60);

  if (medianDiffHours < 0.05) return 'Sub-minute / High-frequency';
  if (medianDiffHours < 1.5) return 'Hourly';
  if (medianDiffHours < 36) return 'Daily';
  if (medianDiffHours < 200) return 'Weekly';
  if (medianDiffHours < 850) return 'Monthly';
  if (medianDiffHours < 2500) return 'Quarterly';
  if (medianDiffHours < 9500) return 'Yearly';
  return 'Irregular / Event-based';
}

export function roundStat(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 10000) / 10000;
}

export function formatCompactNum(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  if (Number.isInteger(val)) return String(val);
  return val.toFixed(2);
}
