export type ColumnType =
  | 'numeric-continuous'
  | 'numeric-discrete'
  | 'categorical'
  | 'binary'
  | 'boolean'
  | 'datetime'
  | 'text'
  | 'identifier'
  | 'constant';

export type IssueSeverity = 'High' | 'Medium' | 'Low';

export type DataRow = Record<string, string | number | boolean | null>;

export interface ParsedDataset {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'csv' | 'excel';
  sheetNames?: string[];
  activeSheet?: string;
  delimiter?: string;
  headers: string[];
  rows: DataRow[];
  totalOriginalRows: number;
  isSampled: boolean;
  warnings: string[];
}

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  std: number;
  q1: number;
  q3: number;
  iqr: number;
  skewness: number;
  kurtosis: number;
  outlierCount: number;
  zeroCount: number;
  negativeCount: number;
  histogram: HistogramBin[];
}

export interface CategoricalValueCount {
  value: string;
  count: number;
  percentage: number;
}

export interface CategoricalStats {
  topValues: CategoricalValueCount[];
  cardinality: number;
  classImbalanceRatio: number | null;
  hasInconsistentCasing: boolean;
  hasWhitespaceIssues: boolean;
}

export interface DatetimeStats {
  min: string;
  max: string;
  spanDays: number;
  inferredFrequency: string;
  detectedFormats: string[];
  hasMixedDateFormats: boolean;
}

export interface TextStats {
  avgLength: number;
  minLength: number;
  maxLength: number;
  sampleValues: string[];
}

export interface ColumnProfile {
  name: string;
  index: number;
  inferredType: ColumnType;
  isMixedType: boolean;
  mixedTypeDetails?: string;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  sentinelCount: number;
  sentinelExamples: string[];
  sampleValues: string[];
  numeric?: NumericStats;
  categorical?: CategoricalStats;
  datetime?: DatetimeStats;
  text?: TextStats;
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  r: number;
}

export interface CorrelationMatrixData {
  columns: string[];
  matrix: number[][];
  highPairs: CorrelationPair[];
}

export interface DataQualityIssue {
  id: string;
  title: string;
  severity: IssueSeverity;
  category:
    | 'missing'
    | 'duplicates'
    | 'outliers'
    | 'constant'
    | 'identifier'
    | 'cardinality'
    | 'mixed-type'
    | 'date-format'
    | 'skewness'
    | 'imbalance'
    | 'leakage'
    | 'formatting'
    | 'sentinel';
  affectedColumns: string[];
  metric: string;
  description: string;
  recommendation: string;
}

export interface QualityScoreBreakdown {
  score: number;
  missingPenalty: number;
  duplicatePenalty: number;
  highIssuePenalty: number;
  mediumIssuePenalty: number;
  highIssueCount: number;
  mediumIssueCount: number;
  formulaText: string;
}

export interface DatasetProfile {
  fileName: string;
  fileSizeBytes: number;
  totalRows: number;
  profiledRows: number;
  isSampled: boolean;
  totalColumns: number;
  memoryEstimateBytes: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  totalMissingCells: number;
  totalMissingPct: number;
  localQualityScore: number;
  qualityScoreBreakdown: QualityScoreBreakdown;
  typeCounts: Record<ColumnType, number>;
  columns: ColumnProfile[];
  correlations: CorrelationMatrixData;
  qualityIssues: DataQualityIssue[];
  sampleRows: DataRow[];
  isCondensedForLLM: boolean;
}

export interface AnalysisContextInput {
  businessGoal: string;
  preferredTargetColumn: string;
  focusObjectiveTitle: string;
}

export interface GeminiDatasetSummary {
  domainGuess: string;
  rowRepresentation: string;
  readinessScore: number;
  readinessReasoning: string;
}

export interface GeminiQualityAssessmentItem {
  issue: string;
  severity: 'High' | 'Medium' | 'Low';
  affectedColumns: string[];
  impact: string;
  recommendedFix: string;
}

export interface GeminiPreprocessingStep {
  stepNumber: number;
  stage: string;
  columns: string[];
  method: string;
  rationale: string;
}

export interface GeminiAnalyticalObjective {
  id: string;
  title: string;
  type:
    | 'classification'
    | 'regression'
    | 'clustering'
    | 'time-series'
    | 'anomaly detection'
    | 'association'
    | 'dimensionality reduction'
    | 'NLP'
    | 'causal'
    | 'recommendation'
    | 'other';
  description: string;
  businessQuestion: string;
  targetVariable: string | null;
  inputFeatures: string[];
  excludedFeatures: Array<{ column: string; reason: string }>;
  feasibilityScore: number;
  priority: 'High' | 'Medium' | 'Low';
  dataPreparationRequirements: string;
}

export interface GeminiAlgorithmCandidate {
  rank: number;
  name: string;
  family: string;
  suitabilityScore: number;
  justification: string;
  advantages: string[];
  disadvantages: string[];
  keyHyperparameters: string[];
  evaluationMetrics: string[];
  expectedPerformance: string;
  trainingComplexity: 'Low' | 'Medium' | 'High';
  dataPreparationNeeded: string;
}

export interface GeminiObjectiveAlgorithms {
  objectiveId: string;
  objectiveTitle: string;
  bestAlgorithm: {
    name: string;
    detailedJustification: string;
    comparisonAgainstRunnerUp: string;
  };
  rankedAlgorithms: GeminiAlgorithmCandidate[];
}

export interface GeminiStatisticalTechnique {
  name: string;
  category: string;
  applicableColumns: string[];
  whyRelevant: string;
  whatItReveals: string;
  plainLanguageExplanation: string;
}

export interface GeminiBusinessApplication {
  useCase: string;
  kpisAffected: string[];
  expectedOutcomes: string;
  howManagersUseFindings: string;
  functionalExamples: {
    finance?: string;
    marketing?: string;
    sales?: string;
    hr?: string;
    operations?: string;
  };
  estimatedBusinessValue: string;
  implementationSteps: string[];
}

export interface GeminiLimitationsAndRisks {
  dataLimitations: string[];
  modelRisks: string[];
  biasAndFairness: string[];
  privacyConcerns: string[];
  overfittingAndCausality: string[];
  keyAssumptions: string[];
}

export interface GeminiNextStep {
  priority: number;
  action: string;
  ownerRole: string;
  expectedEffort: string;
  outcome: string;
}

export interface GeminiValidationStrategy {
  crossValidationScheme: string;
  splitRationale: string;
  primaryMetrics: string[];
  baselineModel: string;
  leakageSafeguards: string[];
}

export interface GeminiAnalysisResponse {
  datasetSummary: GeminiDatasetSummary;
  dataQualityAssessment: GeminiQualityAssessmentItem[];
  preprocessingPlan: GeminiPreprocessingStep[];
  analyticalObjectives: GeminiAnalyticalObjective[];
  algorithmRecommendations: GeminiObjectiveAlgorithms[];
  statisticalTechniques: GeminiStatisticalTechnique[];
  businessInsights: GeminiBusinessApplication[];
  limitationsAndRisks: GeminiLimitationsAndRisks;
  validationStrategy: GeminiValidationStrategy;
  nextSteps: GeminiNextStep[];
}

export type DashboardSection =
  | 'overview'
  | 'preview'
  | 'profile'
  | 'quality'
  | 'objectives'
  | 'algorithms'
  | 'statistics'
  | 'preprocessing'
  | 'business'
  | 'limitations'
  | 'report';
