import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_PROFILE_ROWS,
  SUPPORTED_EXTENSIONS,
} from './constants';
import type { DataRow, ParsedDataset } from '../types';

export interface FileValidationResult {
  valid: boolean;
  extension: string;
  softSizeWarning?: string;
  error?: string;
}

export interface ExcelWorkbookHandle {
  fileName: string;
  fileSizeBytes: number;
  sheetNames: string[];
  workbook: XLSX.WorkBook;
}

export function validateUploadFile(file: File): FileValidationResult {
  const lowerName = file.name.toLowerCase();
  const dotIdx = lowerName.lastIndexOf('.');
  const extension = dotIdx >= 0 ? lowerName.slice(dotIdx) : '';

  if (
    !SUPPORTED_EXTENSIONS.includes(
      extension as (typeof SUPPORTED_EXTENSIONS)[number],
    )
  ) {
    return {
      valid: false,
      extension,
      error: `Unsupported file format "${extension || 'unknown'}". Please upload a .csv, .xlsx, or .xls dataset.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      extension,
      error: 'The selected file is empty (0 bytes). Please choose a non-empty dataset.',
    };
  }

  const softSizeWarning =
    file.size > MAX_FILE_SIZE_BYTES
      ? `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the recommended 25 MB soft limit. Processing runs locally in your browser and may take a few extra seconds.`
      : undefined;

  return {
    valid: true,
    extension,
    softSizeWarning,
  };
}

/**
 * Normalizes column headers: trims whitespace, replaces blank names with Column_N,
 * and deduplicates repeated headers (e.g. Amount, Amount_2).
 */
export function normalizeHeaders(rawHeaders: string[]): {
  headers: string[];
  warnings: string[];
} {
  const warnings: string[] = [];
  const seen = new Map<string, number>();
  let renamedBlanks = 0;
  let renamedDupes = 0;

  const headers = rawHeaders.map((raw, idx) => {
    let base = (raw ?? '').replace(/^\uFEFF/, '').trim();
    if (!base) {
      base = `Column_${idx + 1}`;
      renamedBlanks++;
    }
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    if (count > 0) {
      renamedDupes++;
      return `${base}_${count + 1}`;
    }
    return base;
  });

  if (renamedBlanks > 0) {
    warnings.push(
      `Renamed ${renamedBlanks} blank column header${renamedBlanks > 1 ? 's' : ''} automatically.`,
    );
  }
  if (renamedDupes > 0) {
    warnings.push(
      `Deduplicated ${renamedDupes} duplicate column name${renamedDupes > 1 ? 's' : ''}.`,
    );
  }

  return { headers, warnings };
}

/**
 * Samples up to MAX_PROFILE_ROWS uniformly if dataset exceeds 100k rows.
 */
function capRowsForProfiling(rows: DataRow[]): {
  sampledRows: DataRow[];
  totalOriginalRows: number;
  isSampled: boolean;
} {
  const totalOriginalRows = rows.length;
  if (totalOriginalRows <= MAX_PROFILE_ROWS) {
    return { sampledRows: rows, totalOriginalRows, isSampled: false };
  }

  // Uniform reservoir sample of row indices, then sort ascending to preserve relative row order
  const sampledIndices = new Array<number>(MAX_PROFILE_ROWS);
  for (let i = 0; i < MAX_PROFILE_ROWS; i++) {
    sampledIndices[i] = i;
  }
  for (let i = MAX_PROFILE_ROWS; i < totalOriginalRows; i++) {
    const j = Math.floor(Math.random() * (i + 1));
    if (j < MAX_PROFILE_ROWS) {
      sampledIndices[j] = i;
    }
  }
  sampledIndices.sort((a, b) => a - b);

  const sampledRows = sampledIndices.map((idx) => rows[idx]);
  return { sampledRows, totalOriginalRows, isSampled: true };
}

function decodeBufferWithFallback(buffer: ArrayBuffer): {
  text: string;
  usedFallbackEncoding: boolean;
} {
  const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
  let text = utf8Decoder.decode(buffer);

  // If replacement characters appear frequently, fallback to Windows-1252 / ISO-8859-1
  const replacementCount = (text.match(/\uFFFD/g) ?? []).length;
  if (replacementCount > 2) {
    try {
      const latinDecoder = new TextDecoder('windows-1252');
      text = latinDecoder.decode(buffer);
      return { text, usedFallbackEncoding: true };
    } catch {
      return { text, usedFallbackEncoding: false };
    }
  }

  return { text, usedFallbackEncoding: false };
}

export async function parseCsvFile(file: File): Promise<ParsedDataset> {
  const buffer = await file.arrayBuffer();
  const { text: rawText, usedFallbackEncoding } = decodeBufferWithFallback(buffer);

  // Strip UTF-8 BOM if present
  const cleanText = rawText.replace(/^\uFEFF/, '');
  if (!cleanText.trim()) {
    throw new Error('The CSV file contains no readable rows or headers.');
  }

  const parsed = await new Promise<Papa.ParseResult<string[]>>((resolve, reject) => {
    Papa.parse<string[]>(cleanText, {
      header: false,
      skipEmptyLines: 'greedy',
      delimitersToGuess: [',', ';', '\t', '|'],
      complete: (res) => resolve(res),
      error: (err: Error) => reject(err),
    });
  });

  if (!parsed.data || parsed.data.length === 0) {
    throw new Error('The CSV file is empty.');
  }

  // Skip leading completely blank lines if any slipped through
  let headerRowIdx = 0;
  while (
    headerRowIdx < parsed.data.length &&
    parsed.data[headerRowIdx].every((cell) => !String(cell ?? '').trim())
  ) {
    headerRowIdx++;
  }

  if (headerRowIdx >= parsed.data.length) {
    throw new Error('No header row found in CSV file.');
  }

  const rawHeaderRow = parsed.data[headerRowIdx];
  const { headers, warnings } = normalizeHeaders(rawHeaderRow);

  if (usedFallbackEncoding) {
    warnings.push(
      'Detected non-UTF-8 characters; automatically decoded using Windows-1252 fallback.',
    );
  }

  const rawDataRows = parsed.data.slice(headerRowIdx + 1);
  if (rawDataRows.length === 0) {
    warnings.push('Header-only CSV detected (0 data rows). Statistics will reflect an empty dataset.');
  }

  const rows: DataRow[] = new Array(rawDataRows.length);
  const colCount = headers.length;

  for (let r = 0; r < rawDataRows.length; r++) {
    const arr = rawDataRows[r];
    const obj: DataRow = {};
    for (let c = 0; c < colCount; c++) {
      const val = arr[c];
      if (val === undefined || val === null) {
        obj[headers[c]] = null;
      } else {
        const str = String(val).trim();
        obj[headers[c]] = str.length === 0 ? null : str;
      }
    }
    rows[r] = obj;
  }

  const { sampledRows, totalOriginalRows, isSampled } = capRowsForProfiling(rows);
  if (isSampled) {
    warnings.push(
      `Dataset contains ${totalOriginalRows.toLocaleString()} rows. Profiling a random sample of ${MAX_PROFILE_ROWS.toLocaleString()} rows for responsive browser execution.`,
    );
  }

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileType: 'csv',
    delimiter: parsed.meta.delimiter || ',',
    headers,
    rows: sampledRows,
    totalOriginalRows,
    isSampled,
    warnings,
  };
}

export async function loadExcelWorkbook(file: File): Promise<ExcelWorkbookHandle> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    cellNF: true,
  });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('This Excel workbook contains no readable sheets.');
  }

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    sheetNames: workbook.SheetNames,
    workbook,
  };
}

export function extractExcelSheet(
  handle: ExcelWorkbookHandle,
  sheetName: string,
): ParsedDataset {
  const sheet = handle.workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" could not be found in the workbook.`);
  }

  // Build row grid directly from sheet['!ref'] so cell format metadata (.z / .t / .w)
  // is preserved alongside values, then skip completely blank rows.
  const ref = sheet['!ref'];
  if (!ref) {
    throw new Error(`Sheet "${sheetName}" is empty.`);
  }
  const range = XLSX.utils.decode_range(ref);
  const matrix: unknown[][] = [];

  for (let R = range.s.r; R <= range.e.r; R++) {
    const rowArr: unknown[] = [];
    let rowHasContent = false;
    for (let C = range.s.c; C <= range.e.c; C++) {
      const addr = XLSX.utils.encode_cell({ r: R, c: C });
      const cellObj = sheet[addr] as XLSX.CellObject | undefined;
      if (!cellObj || cellObj.v === undefined || cellObj.v === null) {
        rowArr.push(null);
        continue;
      }

      let val: unknown = cellObj.v;
      // If SheetJS retained an Excel serial date as numeric with a date format string, convert to ISO date
      if (
        cellObj.t === 'n' &&
        typeof val === 'number' &&
        cellObj.z &&
        XLSX.SSF?.is_date(String(cellObj.z))
      ) {
        const dc = XLSX.SSF.parse_date_code(val);
        if (dc && dc.y >= 1900 && dc.y <= 2100) {
          const mm = String(dc.m).padStart(2, '0');
          const dd = String(dc.d).padStart(2, '0');
          val = `${dc.y}-${mm}-${dd}`;
        }
      }

      if (val !== null && String(val).trim() !== '') {
        rowHasContent = true;
      }
      rowArr.push(val);
    }
    if (rowHasContent) {
      matrix.push(rowArr);
    }
  }

  if (matrix.length === 0) {
    throw new Error(`Sheet "${sheetName}" is empty.`);
  }

  const warnings: string[] = [];

  // Handle merged cells or title banners: if row 0 has only 1 filled cell while row 1 has multiple, skip it.
  let headerIdx = 0;
  const firstFilledCount = (matrix[headerIdx] ?? []).filter(
    (c) => c !== null && String(c).trim() !== '',
  ).length;
  if (
    headerIdx + 1 < matrix.length &&
    firstFilledCount === 1 &&
    (matrix[headerIdx + 1] ?? []).filter((c) => c !== null && String(c).trim() !== '').length > 1
  ) {
    headerIdx++;
    warnings.push('Skipped a leading title/merged banner row to locate the true column headers.');
  }

  if (sheet['!merges'] && sheet['!merges'].length > 0) {
    warnings.push(
      `Workbook sheet contains ${sheet['!merges'].length} merged cell region(s); unmerged cell values were extracted.`,
    );
  }

  // Determine widest row length
  let maxCols = (matrix[headerIdx] ?? []).length;
  for (let r = headerIdx + 1; r < Math.min(matrix.length, headerIdx + 50); r++) {
    if (Array.isArray(matrix[r]) && matrix[r].length > maxCols) {
      maxCols = matrix[r].length;
    }
  }

  const rawHeaders: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const cell = matrix[headerIdx]?.[c];
    rawHeaders.push(cell === null || cell === undefined ? '' : String(cell));
  }

  const { headers, warnings: headerWarnings } = normalizeHeaders(rawHeaders);
  warnings.push(...headerWarnings);

  const rawRows = matrix.slice(headerIdx + 1);
  if (rawRows.length === 0) {
    warnings.push('Header-only sheet detected (0 data rows).');
  }

  const rows: DataRow[] = [];
  for (let r = 0; r < rawRows.length; r++) {
    const arr = rawRows[r];
    if (!Array.isArray(arr)) continue;
    const obj: DataRow = {};
    let hasValue = false;
    for (let c = 0; c < headers.length; c++) {
      const cell = arr[c];
      if (cell === null || cell === undefined) {
        obj[headers[c]] = null;
      } else if (cell instanceof Date) {
        obj[headers[c]] = Number.isFinite(cell.getTime())
          ? cell.toISOString().slice(0, 10)
          : null;
        if (obj[headers[c]] !== null) hasValue = true;
      } else if (typeof cell === 'number' || typeof cell === 'boolean') {
        obj[headers[c]] = cell;
        hasValue = true;
      } else {
        const str = String(cell).trim();
        obj[headers[c]] = str.length === 0 ? null : str;
        if (str.length > 0) hasValue = true;
      }
    }
    if (hasValue) {
      rows.push(obj);
    }
  }

  const { sampledRows, totalOriginalRows, isSampled } = capRowsForProfiling(rows);
  if (isSampled) {
    warnings.push(
      `Sheet contains ${totalOriginalRows.toLocaleString()} rows. Profiling a random sample of ${MAX_PROFILE_ROWS.toLocaleString()} rows.`,
    );
  }

  return {
    fileName: handle.fileName,
    fileSizeBytes: handle.fileSizeBytes,
    fileType: 'excel',
    sheetNames: handle.sheetNames,
    activeSheet: sheetName,
    headers,
    rows: sampledRows,
    totalOriginalRows,
    isSampled,
    warnings,
  };
}

/**
 * Generates a realistic 300-row synthetic Telecom Customer Churn dataset
 * featuring numeric, categorical, binary, date, identifier, leakage-candidate,
 * missing values, outliers, and casing inconsistencies for immediate demoing.
 */
export function buildSampleTelecomDataset(): ParsedDataset {
  const rowCount = 300;
  const headers = [
    'customer_id',
    'signup_date',
    'contract_type',
    'payment_method',
    'internet_service',
    'tenure_months',
    'monthly_charges',
    'total_charges',
    'support_tickets_90d',
    'avg_monthly_gb',
    'paperless_billing',
    'senior_citizen',
    'retention_offer_accepted',
    'churned',
  ];

  // Deterministic pseudo-random generator for reproducible sample dataset
  let seed = 4219;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const contracts = ['Month-to-month', 'One year', 'Two year'];
  const payments = [
    'Electronic check',
    'Mailed check',
    'Bank transfer (automatic)',
    'Credit card (automatic)',
  ];
  const internetServices = ['Fiber optic', 'DSL', 'No'];

  const rows: DataRow[] = [];

  for (let i = 1; i <= rowCount; i++) {
    const id = `CUST-${String(10000 + i)}`;
    const contractRoll = rand();
    const contract =
      contractRoll < 0.54
        ? contracts[0]
        : contractRoll < 0.78
          ? contracts[1]
          : contracts[2];

    const internetRoll = rand();
    const internet =
      internetRoll < 0.45
        ? internetServices[0]
        : internetRoll < 0.8
          ? internetServices[1]
          : internetServices[2];

    const payment = payments[Math.floor(rand() * payments.length)];
    const tenure =
      contract === 'Two year'
        ? Math.floor(24 + rand() * 48)
        : contract === 'One year'
          ? Math.floor(12 + rand() * 48)
          : Math.max(1, Math.floor(1 + rand() * 36));

    // Signup date back-computed from 2026-11-01
    const baseMs = Date.UTC(2026, 10, 1);
    const signupMs = baseMs - tenure * 30.4 * 24 * 60 * 60 * 1000;
    const signupDate = new Date(signupMs).toISOString().slice(0, 10);

    let baseCharge = internet === 'Fiber optic' ? 84 : internet === 'DSL' ? 54 : 24;
    baseCharge += (rand() - 0.5) * 26;
    // Inject a few high outliers
    if (i % 47 === 0) baseCharge += 95;
    const monthlyCharges = Math.round(Math.max(18, baseCharge) * 100) / 100;

    // Missingness on total_charges (~4%)
    const totalCharges =
      rand() < 0.04
        ? null
        : Math.round(monthlyCharges * tenure * (0.95 + rand() * 0.1) * 100) / 100;

    // Churn probability driven by contract, tenure, monthly charges, support tickets
    const tickets = Math.floor(
      (contract === 'Month-to-month' ? 2.1 : 0.7) + rand() * 3.2,
    );
    const churnLogit =
      -1.6 +
      (contract === 'Month-to-month' ? 1.45 : -0.7) +
      (internet === 'Fiber optic' ? 0.55 : 0) +
      (monthlyCharges > 85 ? 0.65 : 0) +
      (tickets >= 4 ? 0.9 : 0) -
      tenure * 0.035;
    const churnProb = 1 / (1 + Math.exp(-churnLogit));
    const churned = rand() < churnProb ? 'Yes' : 'No';

    // Target-leakage column (post-churn retention outcome!)
    const retentionOffer =
      churned === 'Yes'
        ? rand() < 0.88
          ? 'Declined_Exit'
          : 'No_Contact'
        : 'Not_Applicable';

    // Inject occasional casing/whitespace variation and missingness
    const paymentFormatted =
      i % 29 === 0 ? ` ${payment.toLowerCase()} ` : payment;
    const avgGb =
      internet === 'No'
        ? 0
        : rand() < 0.03
          ? null
          : Math.round((15 + rand() * 190) * 10) / 10;

    rows.push({
      customer_id: id,
      signup_date: signupDate,
      contract_type: contract,
      payment_method: paymentFormatted,
      internet_service: internet,
      tenure_months: tenure,
      monthly_charges: `$${monthlyCharges.toFixed(2)}`,
      total_charges: totalCharges,
      support_tickets_90d: tickets,
      avg_monthly_gb: avgGb,
      paperless_billing: rand() < 0.62 ? 'Yes' : 'No',
      senior_citizen: rand() < 0.18 ? 1 : 0,
      retention_offer_accepted: retentionOffer,
      churned,
    });
  }

  // Inject 2 exact duplicate rows to exercise duplicate detection
  rows.push({ ...rows[4] });
  rows.push({ ...rows[18] });

  return {
    fileName: 'telecom_customer_churn_sample.csv',
    fileSizeBytes: 34_820,
    fileType: 'csv',
    delimiter: ',',
    headers,
    rows,
    totalOriginalRows: rows.length,
    isSampled: false,
    warnings: [
      'Loaded built-in 302-row Telecom Customer Churn sample dataset (includes currency formatting, missing values, duplicates, outliers, and a leakage-prone column).',
    ],
  };
}
