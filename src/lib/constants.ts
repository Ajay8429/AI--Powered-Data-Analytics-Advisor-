export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen' as const;
export const FLASH_LITE_GEMINI_MODEL = 'gemini-3.5-flash-lite' as const;
export const PRO_GEMINI_MODEL = 'gemini-4-neon' as const;

export type GeminiModelId =
  | typeof DEFAULT_GEMINI_MODEL
  | typeof FLASH_LITE_GEMINI_MODEL
  | typeof PRO_GEMINI_MODEL;

export const GEMINI_MODEL_OPTIONS: ReadonlyArray<{
  id: GeminiModelId;
  label: string;
  description: string;
  requiresPaidKey: boolean;
}> = [
  {
    id: DEFAULT_GEMINI_MODEL,
    label: 'Gemini Flash (Default)',
    description: 'Latest stable Gemini Flash model for balanced analytical synthesis',
    requiresPaidKey: false,
  },
  {
    id: FLASH_LITE_GEMINI_MODEL,
    label: 'Gemini Flash Lite (Fast)',
    description: 'Low-latency Flash Lite model with higher free-tier availability',
    requiresPaidKey: false,
  },
  {
    id: PRO_GEMINI_MODEL,
    label: 'Gemini Pro (Deep Reasoning)',
    description: 'Deeper statistical & modeling analysis (paid tier)',
    requiresPaidKey: true,
  },
];

export const ALGORITHMS_HONESTY_DISCLAIMER =
  'These are recommendations based on dataset characteristics and have not been experimentally validated. Actual performance must be tested on your data.' as const;

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB soft limit
export const MAX_PROFILE_ROWS = 100_000;
export const PREVIEW_ROW_LIMIT = 100;
export const PREVIEW_DEFAULT_PAGE_SIZE = 10;
export const SAMPLE_ROWS_FOR_GEMINI = 20;
export const CORRELATION_COLUMN_CAP = 30;
export const HIGH_CORRELATION_THRESHOLD = 0.8;
export const WIDE_DATASET_COLUMN_CAP = 200;

export const OUTLIER_IQR_MULTIPLIER = 1.5;
export const HIGH_CARDINALITY_THRESHOLD = 50;
export const HIGH_CARDINALITY_RATIO = 0.5;
export const IDENTIFIER_UNIQUENESS_THRESHOLD = 0.95;
export const SKEWNESS_WARNING_THRESHOLD = 2.0;
export const CLASS_IMBALANCE_RATIO_THRESHOLD = 5.0;
export const MISSING_HIGH_PCT_THRESHOLD = 20;
export const MISSING_MEDIUM_PCT_THRESHOLD = 5;

export const SENTINEL_STRINGS = new Set([
  'n/a',
  'na',
  'null',
  'none',
  'nan',
  '?',
  '-',
  '--',
  'missing',
  'unknown',
  '#n/a',
  '#na',
  'nil',
]);

export const SENTINEL_NUMBERS = new Set([-999, -9999, 9999, 99999, -1]);

export const SUPPORTED_EXTENSIONS = ['.csv', '.xlsx', '.xls'] as const;
