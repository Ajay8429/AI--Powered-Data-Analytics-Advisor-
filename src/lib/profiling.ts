import {
  CLASS_IMBALANCE_RATIO_THRESHOLD,
  HIGH_CARDINALITY_RATIO,
  HIGH_CARDINALITY_THRESHOLD,
  IDENTIFIER_UNIQUENESS_THRESHOLD,
  MISSING_HIGH_PCT_THRESHOLD,
  MISSING_MEDIUM_PCT_THRESHOLD,
  SAMPLE_ROWS_FOR_GEMINI,
  SKEWNESS_WARNING_THRESHOLD,
  WIDE_DATASET_COLUMN_CAP,
} from './constants';
import {
  classifyDateFormatPattern,
  computeCorrelationMatrix,
  computeNumericStats,
  detectDateOrder,
  inferDatetimeFrequency,
  isMissingRaw,
  isSentinelValue,
  parseBooleanLike,
  parseDateValue,
  parseNumericValue,
  roundStat,
} from './stats';
import type {
  CategoricalStats,
  ColumnProfile,
  ColumnType,
  DataQualityIssue,
  DatasetProfile,
  DatetimeStats,
  NumericStats,
  ParsedDataset,
  QualityScoreBreakdown,
  TextStats,
} from '../types';

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function emptyTypeCounts(): Record<ColumnType, number> {
  return {
    'numeric-continuous': 0,
    'numeric-discrete': 0,
    categorical: 0,
    binary: 0,
    boolean: 0,
    datetime: 0,
    text: 0,
    identifier: 0,
    constant: 0,
  };
}

function looksLikeIdentifierName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower === 'id' ||
    lower.endsWith('_id') ||
    (lower.endsWith('id') && lower.length <= 8) ||
    lower.includes('uuid') ||
    lower.includes('guid') ||
    lower.includes('ssn') ||
    lower.includes('account_no') ||
    lower.includes('record_key')
  );
}

function looksLikeLeakageName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes('leak') ||
    lower.includes('post_') ||
    lower.includes('after_') ||
    lower.includes('exit_') ||
    lower.includes('retention_offer') ||
    lower.includes('churn_reason') ||
    lower.includes('churn_date') ||
    lower.includes('cancel_date') ||
    lower.includes('resolution_') ||
    lower.includes('actual_payout') ||
    lower.includes('final_status')
  );
}

export async function profileDataset(
  parsed: ParsedDataset,
  onProgress?: (pct: number, message: string) => void,
): Promise<DatasetProfile> {
  const { headers, rows, fileName, fileSizeBytes, totalOriginalRows, isSampled } =
    parsed;
  const totalRows = rows.length;
  const totalColumns = headers.length;

  onProgress?.(5, 'Scanning rows and detecting duplicate records...');
  await yieldToMainThread();

  const rowSignatures = new Set<string>();
  let duplicateRowCount = 0;
  let memoryEstimateBytes = 0;

  for (let r = 0; r < totalRows; r++) {
    const row = rows[r];
    const parts: string[] = new Array(totalColumns);
    for (let c = 0; c < totalColumns; c++) {
      const val = row[headers[c]];
      const str = val === null || val === undefined ? '\x00' : String(val);
      parts[c] = str;
      memoryEstimateBytes += str.length * 2 + 8;
    }
    const sig = parts.join('\x1F');
    if (rowSignatures.has(sig)) {
      duplicateRowCount++;
    } else {
      rowSignatures.add(sig);
    }

    if (r > 0 && r % 20000 === 0) {
      await yieldToMainThread();
    }
  }

  const columns: ColumnProfile[] = [];
  const typeCounts = emptyTypeCounts();
  const numericSeriesForCorr: Array<{
    name: string;
    variance: number;
    series: Array<number | null>;
  }> = [];

  let totalMissingCells = 0;

  for (let c = 0; c < totalColumns; c++) {
    const colName = headers[c];
    const pct = 10 + Math.round(((c + 1) / Math.max(1, totalColumns)) * 75);
    onProgress?.(pct, `Profiling column ${c + 1} of ${totalColumns}: ${colName}`);

    const rawValues: unknown[] = new Array(totalRows);
    const nonNullRaw: unknown[] = [];
    let missingCount = 0;
    let sentinelCount = 0;
    const sentinelExamplesSet = new Set<string>();

    for (let r = 0; r < totalRows; r++) {
      const v = rows[r][colName];
      rawValues[r] = v;
      if (isMissingRaw(v)) {
        missingCount++;
      } else {
        if (isSentinelValue(v)) {
          sentinelCount++;
          if (sentinelExamplesSet.size < 4) sentinelExamplesSet.add(String(v));
        }
        nonNullRaw.push(v);
      }
    }

    totalMissingCells += missingCount;
    const nonNullCount = nonNullRaw.length;
    const missingPct = totalRows > 0 ? roundStat((missingCount / totalRows) * 100) : 0;

    const dateOrder = detectDateOrder(nonNullRaw.slice(0, 100));

    const numericParsed: Array<number | null> = new Array(totalRows).fill(null);
    const validNumbers: number[] = [];
    const validDates: number[] = [];
    const dateFormatPatterns = new Set<string>();
    const validBooleans: boolean[] = [];
    const stringLengths: number[] = [];
    const valueFreq = new Map<string, number>();
    const normalizedLowerMap = new Map<string, Set<string>>();
    let hasWhitespaceIssues = false;

    for (let r = 0; r < totalRows; r++) {
      const v = rawValues[r];
      if (isMissingRaw(v)) continue;

      const strVal = String(v);
      const trimmed = strVal.trim();
      if (strVal !== trimmed || /\s{2,}/.test(trimmed)) {
        hasWhitespaceIssues = true;
      }

      valueFreq.set(trimmed, (valueFreq.get(trimmed) ?? 0) + 1);
      const lowerKey = trimmed.toLowerCase();
      if (!normalizedLowerMap.has(lowerKey)) {
        normalizedLowerMap.set(lowerKey, new Set());
      }
      normalizedLowerMap.get(lowerKey)!.add(trimmed);
      stringLengths.push(trimmed.length);

      const boolVal = parseBooleanLike(v);
      if (boolVal !== null) {
        validBooleans.push(boolVal);
      }

      const numVal = parseNumericValue(v);
      if (numVal !== null) {
        numericParsed[r] = numVal;
        validNumbers.push(numVal);
      } else {
        const dtVal = parseDateValue(v, dateOrder);
        if (dtVal !== null) {
          validDates.push(dtVal);
          const pat = classifyDateFormatPattern(v);
          if (pat) dateFormatPatterns.add(pat);
        }
      }
    }

    const uniqueCount = valueFreq.size;
    const uniquePct = nonNullCount > 0 ? roundStat((uniqueCount / nonNullCount) * 100) : 0;

    const numRatio = nonNullCount > 0 ? validNumbers.length / nonNullCount : 0;
    const dateRatio = nonNullCount > 0 ? validDates.length / nonNullCount : 0;
    const boolRatio = nonNullCount > 0 ? validBooleans.length / nonNullCount : 0;

    let inferredType: ColumnType = 'categorical';
    let isMixedType = false;
    let mixedTypeDetails: string | undefined;

    if (nonNullCount === 0 || uniqueCount <= 1) {
      inferredType = 'constant';
    } else if (boolRatio >= 0.95) {
      inferredType = 'boolean';
    } else if (numRatio >= 0.85) {
      if (numRatio < 0.995) {
        isMixedType = true;
        mixedTypeDetails = `${Math.round(numRatio * 100)}% numeric, ${Math.round((1 - numRatio) * 100)}% non-numeric tokens`;
      }
      const allIntegers = validNumbers.every((n) => Number.isInteger(n));
      if (uniqueCount === 2 && allIntegers && validNumbers.every((n) => n === 0 || n === 1)) {
        inferredType = 'binary';
      } else if (
        allIntegers &&
        nonNullCount >= 20 &&
        uniqueCount / nonNullCount >= IDENTIFIER_UNIQUENESS_THRESHOLD &&
        looksLikeIdentifierName(colName)
      ) {
        inferredType = 'identifier';
      } else if (allIntegers && (uniqueCount <= 30 || uniqueCount / nonNullCount < 0.25)) {
        inferredType = 'numeric-discrete';
      } else {
        inferredType = 'numeric-continuous';
      }
    } else if (dateRatio >= 0.85) {
      if (dateRatio < 0.995) {
        isMixedType = true;
        mixedTypeDetails = `${Math.round(dateRatio * 100)}% valid dates, ${Math.round((1 - dateRatio) * 100)}% unparsed strings`;
      }
      inferredType = 'datetime';
    } else {
      if (numRatio >= 0.15 && numRatio < 0.85) {
        isMixedType = true;
        mixedTypeDetails = `Mixed column: ${Math.round(numRatio * 100)}% numeric and ${Math.round((1 - numRatio) * 100)}% text values`;
      } else if (dateRatio >= 0.15 && dateRatio < 0.85) {
        isMixedType = true;
        mixedTypeDetails = `Mixed column: ${Math.round(dateRatio * 100)}% date values and ${Math.round((1 - dateRatio) * 100)}% text`;
      }

      const avgLen =
        stringLengths.length > 0
          ? stringLengths.reduce((acc, n) => acc + n, 0) / stringLengths.length
          : 0;

      if (uniqueCount === 2) {
        inferredType = 'binary';
      } else if (
        nonNullCount >= 20 &&
        uniqueCount / nonNullCount >= IDENTIFIER_UNIQUENESS_THRESHOLD &&
        avgLen < 64
      ) {
        inferredType = 'identifier';
      } else if (avgLen > 45 || (uniqueCount / Math.max(1, nonNullCount) > 0.7 && avgLen > 24)) {
        inferredType = 'text';
      } else {
        inferredType = 'categorical';
      }
    }

    typeCounts[inferredType]++;

    let numericStats: NumericStats | undefined;
    let categoricalStats: CategoricalStats | undefined;
    let datetimeStats: DatetimeStats | undefined;
    let textStats: TextStats | undefined;

    if (
      (inferredType === 'numeric-continuous' ||
        inferredType === 'numeric-discrete' ||
        (inferredType === 'binary' && validNumbers.length === nonNullCount)) &&
      validNumbers.length > 0
    ) {
      numericStats = computeNumericStats(validNumbers);
      if (
        inferredType === 'numeric-continuous' ||
        inferredType === 'numeric-discrete'
      ) {
        numericSeriesForCorr.push({
          name: colName,
          variance: numericStats.std * numericStats.std,
          series: numericParsed,
        });
      }
    }

    if (
      inferredType === 'categorical' ||
      inferredType === 'binary' ||
      inferredType === 'boolean' ||
      inferredType === 'constant'
    ) {
      const sortedEntries = [...valueFreq.entries()].sort((a, b) => b[1] - a[1]);
      const topValues = sortedEntries.slice(0, 5).map(([value, count]) => ({
        value,
        count,
        percentage: nonNullCount > 0 ? roundStat((count / nonNullCount) * 100) : 0,
      }));

      let classImbalanceRatio: number | null = null;
      if (sortedEntries.length >= 2 && sortedEntries.length <= 20) {
        const majority = sortedEntries[0][1];
        const minority = sortedEntries[sortedEntries.length - 1][1];
        if (minority > 0) {
          classImbalanceRatio = roundStat(majority / minority);
        }
      }

      let hasInconsistentCasing = false;
      for (const variants of normalizedLowerMap.values()) {
        if (variants.size > 1) {
          hasInconsistentCasing = true;
          break;
        }
      }

      categoricalStats = {
        topValues,
        cardinality: uniqueCount,
        classImbalanceRatio,
        hasInconsistentCasing,
        hasWhitespaceIssues,
      };
    }

    if (inferredType === 'datetime' && validDates.length > 0) {
      const sortedDates = [...validDates].sort((a, b) => a - b);
      const minMs = sortedDates[0];
      const maxMs = sortedDates[sortedDates.length - 1];
      const spanDays = roundStat((maxMs - minMs) / (1000 * 60 * 60 * 24));
      const detectedFormats = [...dateFormatPatterns];
      datetimeStats = {
        min: new Date(minMs).toISOString().slice(0, 10),
        max: new Date(maxMs).toISOString().slice(0, 10),
        spanDays,
        inferredFrequency: inferDatetimeFrequency(sortedDates),
        detectedFormats,
        hasMixedDateFormats: detectedFormats.length > 1,
      };
    }

    if (inferredType === 'text' && stringLengths.length > 0) {
      const avgLength = roundStat(
        stringLengths.reduce((a, b) => a + b, 0) / stringLengths.length,
      );
      const minLength = Math.min(...stringLengths);
      const maxLength = Math.max(...stringLengths);
      const sampleValues = [...valueFreq.keys()].slice(0, 5);
      textStats = { avgLength, minLength, maxLength, sampleValues };
    }

    const sampleValues = [...valueFreq.keys()].slice(0, 4);

    columns.push({
      name: colName,
      index: c,
      inferredType,
      isMixedType,
      mixedTypeDetails,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount,
      uniquePct,
      sentinelCount,
      sentinelExamples: [...sentinelExamplesSet],
      sampleValues,
      numeric: numericStats,
      categorical: categoricalStats,
      datetime: datetimeStats,
      text: textStats,
    });

    if (c % 5 === 0) {
      await yieldToMainThread();
    }
  }

  onProgress?.(90, 'Computing numeric correlations and quality diagnostics...');
  await yieldToMainThread();

  const correlations = computeCorrelationMatrix(numericSeriesForCorr);
  const totalCells = totalRows * totalColumns;
  const totalMissingPct =
    totalCells > 0 ? roundStat((totalMissingCells / totalCells) * 100) : 0;
  const duplicateRowPct =
    totalRows > 0 ? roundStat((duplicateRowCount / totalRows) * 100) : 0;

  const qualityIssues = buildQualityIssues(
    columns,
    correlations.highPairs,
    duplicateRowCount,
    duplicateRowPct,
    totalRows,
  );

  // Transparent quality score calculation
  const highIssueCount = qualityIssues.filter((i) => i.severity === 'High').length;
  const mediumIssueCount = qualityIssues.filter((i) => i.severity === 'Medium').length;
  const missingPenalty = roundStat(totalMissingPct * 0.9);
  const duplicatePenalty = roundStat(duplicateRowPct * 0.6);
  const highIssuePenalty = highIssueCount * 9;
  const mediumIssuePenalty = roundStat(mediumIssueCount * 3.5);
  const totalPenalty = Math.min(
    75,
    missingPenalty + duplicatePenalty + highIssuePenalty + mediumIssuePenalty,
  );
  const localQualityScore = Math.max(
    10,
    Math.round(totalRows === 0 ? 0 : 100 - totalPenalty),
  );

  const qualityScoreBreakdown: QualityScoreBreakdown = {
    score: localQualityScore,
    missingPenalty,
    duplicatePenalty,
    highIssuePenalty,
    mediumIssuePenalty,
    highIssueCount,
    mediumIssueCount,
    formulaText:
      'Quality Score = 100 − min(75, Missing% × 0.9 + Duplicate% × 0.6 + HighIssues × 9 + MediumIssues × 3.5)',
  };

  onProgress?.(100, 'Local profiling complete');

  const sampleRows =
    rows.length <= SAMPLE_ROWS_FOR_GEMINI
      ? rows
      : Array.from({ length: SAMPLE_ROWS_FOR_GEMINI }, (_, idx) => {
          const rowIndex = Math.floor(
            (idx * (rows.length - 1)) / (SAMPLE_ROWS_FOR_GEMINI - 1),
          );
          return rows[rowIndex];
        });

  return {
    fileName,
    fileSizeBytes,
    totalRows: totalOriginalRows,
    profiledRows: totalRows,
    isSampled,
    totalColumns,
    memoryEstimateBytes,
    duplicateRowCount,
    duplicateRowPct,
    totalMissingCells,
    totalMissingPct,
    localQualityScore,
    qualityScoreBreakdown,
    typeCounts,
    columns,
    correlations,
    qualityIssues,
    sampleRows,
    isCondensedForLLM: totalColumns > WIDE_DATASET_COLUMN_CAP,
  };
}

function buildQualityIssues(
  columns: ColumnProfile[],
  highCorrPairs: Array<{ colA: string; colB: string; r: number }>,
  duplicateRowCount: number,
  duplicateRowPct: number,
  totalRows: number,
): DataQualityIssue[] {
  const issues: DataQualityIssue[] = [];
  let seq = 1;

  if (totalRows === 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Dataset contains zero data rows',
      severity: 'High',
      category: 'missing',
      affectedColumns: columns.map((c) => c.name),
      metric: '0 rows',
      description: 'Only headers were found in this file; no records exist to model or analyze.',
      recommendation: 'Verify the exported dataset or select another sheet with populated records.',
    });
    return issues;
  }

  if (duplicateRowCount > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Exact duplicate rows detected',
      severity: duplicateRowPct >= 5 ? 'High' : 'Medium',
      category: 'duplicates',
      affectedColumns: ['All columns'],
      metric: `${duplicateRowCount.toLocaleString()} rows (${duplicateRowPct}%)`,
      description:
        'Identical records inflate sample weights, bias cross-validation metrics, and risk train/test data leakage.',
      recommendation:
        'Deduplicate records prior to splitting unless repeated identical observations represent valid event counts.',
    });
  }

  const highMissingCols = columns.filter((c) => c.missingPct >= MISSING_HIGH_PCT_THRESHOLD);
  const medMissingCols = columns.filter(
    (c) =>
      c.missingPct >= MISSING_MEDIUM_PCT_THRESHOLD &&
      c.missingPct < MISSING_HIGH_PCT_THRESHOLD,
  );
  const lowMissingCols = columns.filter(
    (c) => c.missingPct > 0 && c.missingPct < MISSING_MEDIUM_PCT_THRESHOLD,
  );

  if (highMissingCols.length > 0) {
    const worst = [...highMissingCols].sort((a, b) => b.missingPct - a.missingPct)[0];
    issues.push({
      id: `qi-${seq++}`,
      title: 'Severe missing data in key columns',
      severity: 'High',
      category: 'missing',
      affectedColumns: highMissingCols.map((c) => c.name),
      metric: `Up to ${worst.missingPct}% missing`,
      description: `${highMissingCols.length} column(s) miss more than ${MISSING_HIGH_PCT_THRESHOLD}% of values, risking biased imputation or signal loss.`,
      recommendation:
        'Evaluate whether missingness is informative (add a missingness indicator flag) or drop columns with >60% missingness.',
    });
  }

  if (medMissingCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Moderate missingness requiring imputation',
      severity: 'Medium',
      category: 'missing',
      affectedColumns: medMissingCols.map((c) => c.name),
      metric: `${medMissingCols.length} column(s) (${MISSING_MEDIUM_PCT_THRESHOLD}–${MISSING_HIGH_PCT_THRESHOLD}%)`,
      description: 'Several features have partial gaps that will cause linear/neural models to fail if unaddressed.',
      recommendation:
        'Apply median/iterative imputation for skewed numeric features and explicit "Missing" categories for categoricals inside the CV pipeline.',
    });
  }

  if (lowMissingCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Minor missing values present',
      severity: 'Low',
      category: 'missing',
      affectedColumns: lowMissingCols.map((c) => c.name),
      metric: `${lowMissingCols.length} column(s) (<${MISSING_MEDIUM_PCT_THRESHOLD}%)`,
      description: 'Small gaps exist across a few columns.',
      recommendation: 'Use simple fold-safe imputation (median or mode) fitted strictly on training folds.',
    });
  }

  const constantCols = columns.filter((c) => c.inferredType === 'constant');
  if (constantCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Zero-variance or all-null columns',
      severity: 'High',
      category: 'constant',
      affectedColumns: constantCols.map((c) => c.name),
      metric: `${constantCols.length} column(s)`,
      description: 'Constant or completely empty columns carry zero predictive variance and break scaling/correlation.',
      recommendation: 'Drop these columns before model training.',
    });
  }

  const idCols = columns.filter((c) => c.inferredType === 'identifier');
  if (idCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Near-unique identifier columns detected',
      severity: 'High',
      category: 'identifier',
      affectedColumns: idCols.map((c) => c.name),
      metric: `${idCols.length} column(s) (≥95% unique)`,
      description: 'Identifier columns cause severe memorization and overfitting if left in modeling features.',
      recommendation: 'Exclude identifier columns from feature matrices; retain only as join keys or group split keys.',
    });
  }

  const leakageByName = columns.filter((c) => looksLikeLeakageName(c.name));
  if (leakageByName.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Potential target leakage column(s)',
      severity: 'High',
      category: 'leakage',
      affectedColumns: leakageByName.map((c) => c.name),
      metric: `${leakageByName.length} suspicious column(s)`,
      description:
        'Column names indicate post-event, resolution, or target-derived information unavailable at prediction time.',
      recommendation:
        'Audit data lineage carefully and exclude post-outcome variables prior to training.',
    });
  }

  if (highCorrPairs.length > 0) {
    const involvedCols = Array.from(
      new Set(highCorrPairs.flatMap((p) => [p.colA, p.colB])),
    );
    const maxPair = highCorrPairs[0];
    issues.push({
      id: `qi-${seq++}`,
      title: 'Strong collinearity among numeric features',
      severity: Math.abs(maxPair.r) >= 0.95 ? 'High' : 'Medium',
      category: 'leakage',
      affectedColumns: involvedCols,
      metric: `${highCorrPairs.length} pair(s) with |r| ≥ 0.80 (max r=${maxPair.r})`,
      description:
        'Highly redundant numeric pairs destabilize linear/logistic coefficients and can signal derived target leakage.',
      recommendation:
        'Inspect Variance Inflation Factor (VIF), drop redundant columns, or apply regularized/tree-based models.',
    });
  }

  const mixedCols = columns.filter((c) => c.isMixedType);
  if (mixedCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Mixed data types inside columns',
      severity: 'High',
      category: 'mixed-type',
      affectedColumns: mixedCols.map((c) => c.name),
      metric: `${mixedCols.length} column(s)`,
      description:
        'Columns contain a blend of numeric/date values and stray text tokens, preventing clean numeric parsing.',
      recommendation:
        'Standardize formats, coerce invalid tokens to NaN, and inspect malformed source rows.',
    });
  }

  const mixedDateCols = columns.filter((c) => c.datetime?.hasMixedDateFormats);
  if (mixedDateCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Mixed date formats within datetime columns',
      severity: 'Medium',
      category: 'date-format',
      affectedColumns: mixedDateCols.map((c) => c.name),
      metric: mixedDateCols
        .map((c) => `${c.name}: ${c.datetime?.detectedFormats.join(' & ')}`)
        .join('; '),
      description:
        'Multiple date conventions (e.g., ISO vs slash formats) appear in the same column, risking month/day swaps.',
      recommendation:
        'Parse explicitly with a canonical format and normalize all timestamps to ISO-8601 (YYYY-MM-DD).',
    });
  }

  const sentinelCols = columns.filter((c) => c.sentinelCount > 0);
  if (sentinelCols.length > 0) {
    const totalSentinels = sentinelCols.reduce((sum, c) => sum + c.sentinelCount, 0);
    issues.push({
      id: `qi-${seq++}`,
      title: 'Suspicious placeholder / sentinel values',
      severity: totalSentinels > totalRows * 0.02 ? 'High' : 'Medium',
      category: 'sentinel',
      affectedColumns: sentinelCols.map((c) => c.name),
      metric: `${totalSentinels.toLocaleString()} sentinel occurrences`,
      description: `Detected placeholder codes (such as ${sentinelCols
        .flatMap((c) => c.sentinelExamples)
        .slice(0, 4)
        .join(', ')}) that distort averages if treated as real measurements.`,
      recommendation: 'Map sentinel tokens explicitly to NULL/NaN before profiling or imputation.',
    });
  }

  const highCardCols = columns.filter(
    (c) =>
      c.inferredType === 'categorical' &&
      c.categorical &&
      (c.categorical.cardinality >= HIGH_CARDINALITY_THRESHOLD ||
        (c.nonNullCount >= 40 &&
          c.categorical.cardinality / c.nonNullCount >= HIGH_CARDINALITY_RATIO)),
  );
  if (highCardCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'High-cardinality categorical features',
      severity: 'Medium',
      category: 'cardinality',
      affectedColumns: highCardCols.map((c) => c.name),
      metric: `Up to ${Math.max(...highCardCols.map((c) => c.uniqueCount))} unique categories`,
      description: 'Naive one-hot encoding will cause sparse, high-dimensional feature explosion.',
      recommendation:
        'Use out-of-fold target encoding, frequency encoding, CatBoost native handling, or rare-category grouping.',
    });
  }

  const outlierCols = columns.filter(
    (c) => c.numeric && c.numeric.outlierCount > 0 && c.nonNullCount >= 10,
  );
  if (outlierCols.length > 0) {
    const highOutlierCols = outlierCols.filter(
      (c) => c.numeric!.outlierCount / c.nonNullCount >= 0.05,
    );
    issues.push({
      id: `qi-${seq++}`,
      title: 'Statistical outliers detected (1.5×IQR rule)',
      severity: highOutlierCols.length > 0 ? 'Medium' : 'Low',
      category: 'outliers',
      affectedColumns: outlierCols.map((c) => c.name),
      metric: `${outlierCols.reduce((s, c) => s + (c.numeric?.outlierCount ?? 0), 0).toLocaleString()} outlier points`,
      description:
        'Extreme values outside 1.5×IQR fences can skew means, standard scaling, and regression loss.',
      recommendation:
        'Verify whether extremes are valid tail events or sensor/entry errors; consider RobustScaler, winsorization, or tree ensembles.',
    });
  }

  const skewedCols = columns.filter(
    (c) => c.numeric && Math.abs(c.numeric.skewness) >= SKEWNESS_WARNING_THRESHOLD,
  );
  if (skewedCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Heavily skewed numeric distributions',
      severity: 'Low',
      category: 'skewness',
      affectedColumns: skewedCols.map((c) => c.name),
      metric: `|skew| ≥ ${SKEWNESS_WARNING_THRESHOLD}`,
      description: 'Strong asymmetry reduces linear/distance-based model performance.',
      recommendation: 'Evaluate log1p or Yeo-Johnson power transformations for linear and neural pipelines.',
    });
  }

  const imbalancedCols = columns.filter(
    (c) =>
      c.categorical?.classImbalanceRatio !== null &&
      c.categorical?.classImbalanceRatio !== undefined &&
      c.categorical.classImbalanceRatio >= CLASS_IMBALANCE_RATIO_THRESHOLD,
  );
  if (imbalancedCols.length > 0) {
    const worstRatio = Math.max(
      ...imbalancedCols.map((c) => c.categorical?.classImbalanceRatio ?? 1),
    );
    issues.push({
      id: `qi-${seq++}`,
      title: 'Class imbalance in binary/categorical columns',
      severity: worstRatio >= 10 ? 'High' : 'Medium',
      category: 'imbalance',
      affectedColumns: imbalancedCols.map((c) => c.name),
      metric: `Up to ${worstRatio}:1 ratio`,
      description:
        'Severe class imbalance makes raw accuracy misleading and biases models toward the majority class.',
      recommendation:
        'Use stratified CV, class-weighted loss, PR-AUC/F1 evaluation, and threshold tuning if used as a target.',
    });
  }

  const formattingCols = columns.filter(
    (c) =>
      c.categorical &&
      (c.categorical.hasInconsistentCasing || c.categorical.hasWhitespaceIssues),
  );
  if (formattingCols.length > 0) {
    issues.push({
      id: `qi-${seq++}`,
      title: 'Inconsistent casing or leading/trailing whitespace',
      severity: 'Low',
      category: 'formatting',
      affectedColumns: formattingCols.map((c) => c.name),
      metric: `${formattingCols.length} column(s)`,
      description: 'String categories split into duplicate groups due to capitalization or stray spaces.',
      recommendation: 'Apply .trim() and canonical case normalization before encoding.',
    });
  }

  const order: Record<'High' | 'Medium' | 'Low', number> = {
    High: 0,
    Medium: 1,
    Low: 2,
  };
  issues.sort((a, b) => order[a.severity] - order[b.severity]);

  return issues;
}
