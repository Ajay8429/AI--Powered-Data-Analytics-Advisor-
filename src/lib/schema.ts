import type { GeminiAnalysisResponse } from '../types';

/**
 * Schema descriptor compatible with @google/genai `responseSchema`.
 * Shared between server and client runtime validation with zero @google/genai client imports.
 */
export const GEMINI_ANALYSIS_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'datasetSummary',
    'dataQualityAssessment',
    'preprocessingPlan',
    'analyticalObjectives',
    'algorithmRecommendations',
    'statisticalTechniques',
    'businessInsights',
    'limitationsAndRisks',
    'validationStrategy',
    'nextSteps',
  ],
  properties: {
    datasetSummary: {
      type: 'OBJECT',
      required: [
        'domainGuess',
        'rowRepresentation',
        'readinessScore',
        'readinessReasoning',
      ],
      properties: {
        domainGuess: { type: 'STRING' },
        rowRepresentation: { type: 'STRING' },
        readinessScore: { type: 'INTEGER' },
        readinessReasoning: { type: 'STRING' },
      },
    },
    dataQualityAssessment: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'issue',
          'severity',
          'affectedColumns',
          'impact',
          'recommendedFix',
        ],
        properties: {
          issue: { type: 'STRING' },
          severity: { type: 'STRING', enum: ['High', 'Medium', 'Low'] },
          affectedColumns: { type: 'ARRAY', items: { type: 'STRING' } },
          impact: { type: 'STRING' },
          recommendedFix: { type: 'STRING' },
        },
      },
    },
    preprocessingPlan: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['stepNumber', 'stage', 'columns', 'method', 'rationale'],
        properties: {
          stepNumber: { type: 'INTEGER' },
          stage: { type: 'STRING' },
          columns: { type: 'ARRAY', items: { type: 'STRING' } },
          method: { type: 'STRING' },
          rationale: { type: 'STRING' },
        },
      },
    },
    analyticalObjectives: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'id',
          'title',
          'type',
          'description',
          'businessQuestion',
          'targetVariable',
          'inputFeatures',
          'excludedFeatures',
          'feasibilityScore',
          'priority',
          'dataPreparationRequirements',
        ],
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          type: {
            type: 'STRING',
            enum: [
              'classification',
              'regression',
              'clustering',
              'time-series',
              'anomaly detection',
              'association',
              'dimensionality reduction',
              'NLP',
              'causal',
              'recommendation',
              'other',
            ],
          },
          description: { type: 'STRING' },
          businessQuestion: { type: 'STRING' },
          targetVariable: { type: 'STRING', nullable: true },
          inputFeatures: { type: 'ARRAY', items: { type: 'STRING' } },
          excludedFeatures: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['column', 'reason'],
              properties: {
                column: { type: 'STRING' },
                reason: { type: 'STRING' },
              },
            },
          },
          feasibilityScore: { type: 'INTEGER' },
          priority: { type: 'STRING', enum: ['High', 'Medium', 'Low'] },
          dataPreparationRequirements: { type: 'STRING' },
        },
      },
    },
    algorithmRecommendations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'objectiveId',
          'objectiveTitle',
          'bestAlgorithm',
          'rankedAlgorithms',
        ],
        properties: {
          objectiveId: { type: 'STRING' },
          objectiveTitle: { type: 'STRING' },
          bestAlgorithm: {
            type: 'OBJECT',
            required: [
              'name',
              'detailedJustification',
              'comparisonAgainstRunnerUp',
            ],
            properties: {
              name: { type: 'STRING' },
              detailedJustification: { type: 'STRING' },
              comparisonAgainstRunnerUp: { type: 'STRING' },
            },
          },
          rankedAlgorithms: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: [
                'rank',
                'name',
                'family',
                'suitabilityScore',
                'justification',
                'advantages',
                'disadvantages',
                'keyHyperparameters',
                'evaluationMetrics',
                'expectedPerformance',
                'trainingComplexity',
                'dataPreparationNeeded',
              ],
              properties: {
                rank: { type: 'INTEGER' },
                name: { type: 'STRING' },
                family: { type: 'STRING' },
                suitabilityScore: { type: 'INTEGER' },
                justification: { type: 'STRING' },
                advantages: { type: 'ARRAY', items: { type: 'STRING' } },
                disadvantages: { type: 'ARRAY', items: { type: 'STRING' } },
                keyHyperparameters: { type: 'ARRAY', items: { type: 'STRING' } },
                evaluationMetrics: { type: 'ARRAY', items: { type: 'STRING' } },
                expectedPerformance: { type: 'STRING' },
                trainingComplexity: {
                  type: 'STRING',
                  enum: ['Low', 'Medium', 'High'],
                },
                dataPreparationNeeded: { type: 'STRING' },
              },
            },
          },
        },
      },
    },
    statisticalTechniques: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'name',
          'category',
          'applicableColumns',
          'whyRelevant',
          'whatItReveals',
          'plainLanguageExplanation',
        ],
        properties: {
          name: { type: 'STRING' },
          category: { type: 'STRING' },
          applicableColumns: { type: 'ARRAY', items: { type: 'STRING' } },
          whyRelevant: { type: 'STRING' },
          whatItReveals: { type: 'STRING' },
          plainLanguageExplanation: { type: 'STRING' },
        },
      },
    },
    businessInsights: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'useCase',
          'kpisAffected',
          'expectedOutcomes',
          'howManagersUseFindings',
          'functionalExamples',
          'estimatedBusinessValue',
          'implementationSteps',
        ],
        properties: {
          useCase: { type: 'STRING' },
          kpisAffected: { type: 'ARRAY', items: { type: 'STRING' } },
          expectedOutcomes: { type: 'STRING' },
          howManagersUseFindings: { type: 'STRING' },
          functionalExamples: {
            type: 'OBJECT',
            properties: {
              finance: { type: 'STRING' },
              marketing: { type: 'STRING' },
              sales: { type: 'STRING' },
              hr: { type: 'STRING' },
              operations: { type: 'STRING' },
            },
          },
          estimatedBusinessValue: { type: 'STRING' },
          implementationSteps: { type: 'ARRAY', items: { type: 'STRING' } },
        },
      },
    },
    limitationsAndRisks: {
      type: 'OBJECT',
      required: [
        'dataLimitations',
        'modelRisks',
        'biasAndFairness',
        'privacyConcerns',
        'overfittingAndCausality',
        'keyAssumptions',
      ],
      properties: {
        dataLimitations: { type: 'ARRAY', items: { type: 'STRING' } },
        modelRisks: { type: 'ARRAY', items: { type: 'STRING' } },
        biasAndFairness: { type: 'ARRAY', items: { type: 'STRING' } },
        privacyConcerns: { type: 'ARRAY', items: { type: 'STRING' } },
        overfittingAndCausality: { type: 'ARRAY', items: { type: 'STRING' } },
        keyAssumptions: { type: 'ARRAY', items: { type: 'STRING' } },
      },
    },
    validationStrategy: {
      type: 'OBJECT',
      required: [
        'crossValidationScheme',
        'splitRationale',
        'primaryMetrics',
        'baselineModel',
        'leakageSafeguards',
      ],
      properties: {
        crossValidationScheme: { type: 'STRING' },
        splitRationale: { type: 'STRING' },
        primaryMetrics: { type: 'ARRAY', items: { type: 'STRING' } },
        baselineModel: { type: 'STRING' },
        leakageSafeguards: { type: 'ARRAY', items: { type: 'STRING' } },
      },
    },
    nextSteps: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'priority',
          'action',
          'ownerRole',
          'expectedEffort',
          'outcome',
        ],
        properties: {
          priority: { type: 'INTEGER' },
          action: { type: 'STRING' },
          ownerRole: { type: 'STRING' },
          expectedEffort: { type: 'STRING' },
          outcome: { type: 'STRING' },
        },
      },
    },
  },
} as const;

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function validateGeminiAnalysisResponse(
  raw: unknown,
): { valid: true; data: GeminiAnalysisResponse } | { valid: false; reason: string } {
  if (!isRecord(raw)) {
    return { valid: false, reason: 'Response root is not a JSON object.' };
  }

  if (!isRecord(raw.datasetSummary)) {
    return { valid: false, reason: 'Missing datasetSummary object.' };
  }
  if (
    typeof raw.datasetSummary.domainGuess !== 'string' ||
    typeof raw.datasetSummary.rowRepresentation !== 'string' ||
    typeof raw.datasetSummary.readinessScore !== 'number' ||
    typeof raw.datasetSummary.readinessReasoning !== 'string'
  ) {
    return { valid: false, reason: 'Invalid datasetSummary fields.' };
  }

  if (!Array.isArray(raw.dataQualityAssessment)) {
    return { valid: false, reason: 'dataQualityAssessment must be an array.' };
  }
  if (!Array.isArray(raw.preprocessingPlan) || raw.preprocessingPlan.length === 0) {
    return { valid: false, reason: 'preprocessingPlan must be a non-empty array.' };
  }
  if (!Array.isArray(raw.analyticalObjectives) || raw.analyticalObjectives.length === 0) {
    return { valid: false, reason: 'analyticalObjectives must be a non-empty array.' };
  }
  for (const obj of raw.analyticalObjectives) {
    if (
      !isRecord(obj) ||
      typeof obj.id !== 'string' ||
      typeof obj.title !== 'string' ||
      typeof obj.feasibilityScore !== 'number'
    ) {
      return { valid: false, reason: 'Invalid analyticalObjectives item shape.' };
    }
  }

  if (
    !Array.isArray(raw.algorithmRecommendations) ||
    raw.algorithmRecommendations.length === 0
  ) {
    return { valid: false, reason: 'algorithmRecommendations must be a non-empty array.' };
  }
  for (const rec of raw.algorithmRecommendations) {
    if (
      !isRecord(rec) ||
      typeof rec.objectiveId !== 'string' ||
      !isRecord(rec.bestAlgorithm) ||
      !Array.isArray(rec.rankedAlgorithms) ||
      rec.rankedAlgorithms.length === 0
    ) {
      return { valid: false, reason: 'Invalid algorithmRecommendations item shape.' };
    }
  }

  if (!Array.isArray(raw.statisticalTechniques)) {
    return { valid: false, reason: 'statisticalTechniques must be an array.' };
  }
  if (!Array.isArray(raw.businessInsights)) {
    return { valid: false, reason: 'businessInsights must be an array.' };
  }
  if (!isRecord(raw.limitationsAndRisks)) {
    return { valid: false, reason: 'limitationsAndRisks must be an object.' };
  }
  if (!Array.isArray(raw.nextSteps)) {
    return { valid: false, reason: 'nextSteps must be an array.' };
  }
  if (
    !isRecord(raw.validationStrategy) ||
    typeof raw.validationStrategy.crossValidationScheme !== 'string'
  ) {
    return { valid: false, reason: 'Invalid validationStrategy object.' };
  }

  return { valid: true, data: raw as unknown as GeminiAnalysisResponse };
}
