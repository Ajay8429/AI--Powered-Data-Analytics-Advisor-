import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, type Schema } from '@google/genai';
import {
  GEMINI_ANALYSIS_RESPONSE_SCHEMA,
  validateGeminiAnalysisResponse,
} from './src/lib/schema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-4-neon',
]);

const SYSTEM_INSTRUCTION = `You are a Principal Data Scientist, Applied ML Architect, and Business Analytics Advisor speaking to MBA Finance students and business managers.

CRITICAL RULES — FOLLOW STRICTLY:
1. Ground every recommendation strictly in the provided dataset profile. Reference actual column names, observed types, missingness percentages, skewness, outliers, cardinality, correlation pairs, and row counts.
2. NEVER invent columns, categories, values, or statistics.
3. HONESTY RULE: NEVER claim that models were trained or tested, and NEVER invent accuracy, R2, F1, RMSE, AUC, or any numeric performance result.
   - "suitabilityScore" (0-100) measures FIT of the algorithm to dataset characteristics (sample size, feature types, linearity, missingness, imbalance, dimensionality), NOT predictive accuracy.
   - "expectedPerformance" must be purely qualitative (e.g., "Moderate to High (subject to empirical validation on held-out folds)") with an explicit caveat.
   - "evaluationMetrics" must contain metric NAMES only (e.g., ["PR-AUC", "Log Loss", "Brier Score"]), NEVER fabricated scores.
4. Multiple Objectives & Open Algorithm Space: Identify MULTIPLE distinct, complementary analytical objectives supported by this dataset (typically 3 to 5 objectives spanning supervised prediction, segmentation/clustering, anomaly detection, time-series forecasting, causal inference, or dimensionality reduction when columns justify them), and rank 3 to 5 diverse candidate algorithms per objective from across classical ML, ensembles, time-series, clustering, anomaly detection, survival analysis, NLP, recommender systems, causal inference, or deep learning. Never rely on a fixed template list. Adapt completely to the uploaded dataset.
5. Do NOT assume every dataset has a supervised target variable: unsupervised objectives (clustering, anomaly detection, PCA/dimensionality reduction, association) MUST set targetVariable to null.
6. Explicitly warn about target leakage candidates and identifier columns in dataQualityAssessment, preprocessingPlan, validationStrategy, and objective excludedFeatures. NEVER include identifier or leakage columns inside inputFeatures.
7. State uncertainty explicitly whenever data is insufficient (e.g., small row count, few features, high missingness, observational causality limits).
8. Audience clarity: use plain, accessible business language alongside technical terms, briefly explaining statistical/ML concepts in simple terms. In businessInsights, explain how managers can act on findings and include concrete practical examples across Finance, Marketing, Sales, HR, and Operations wherever relevant to this dataset.
9. Output ONLY valid JSON conforming strictly to the provided responseSchema.`;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiApiError(err: unknown): {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
} {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message:
        'Gemini API quota or rate limit reached (429). Wait a moment and retry, switch to Gemini Flash Lite in the Model selector, or select a billing-enabled API key in Settings > Secrets.',
      retryable: false,
    };
  }
  if (
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('api_key_invalid') ||
    (lower.includes('400') && lower.includes('api key'))
  ) {
    return {
      status: 403,
      code: 'AUTH_ERROR',
      message:
        'Gemini API key is missing, invalid, or lacks permission for this model. Verify GEMINI_API_KEY in Settings > Secrets.',
      retryable: false,
    };
  }
  if (lower.includes('safety') || lower.includes('blocked')) {
    return {
      status: 422,
      code: 'SAFETY_BLOCK',
      message:
        'The analysis response was blocked by Gemini safety filters. Try adjusting your context prompt or removing sensitive free-text values.',
      retryable: false,
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded')) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Gemini service is temporarily overloaded (503). Please retry shortly.',
      retryable: true,
    };
  }
  return {
    status: 500,
    code: 'UNKNOWN',
    message: `Gemini analysis error: ${rawMessage}`,
    retryable: true,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getGeminiClient()),
    });
  });

  app.post('/api/analyze', async (req, res) => {
    const client = getGeminiClient();
    if (!client) {
      res.status(403).json({
        code: 'AUTH_ERROR',
        error:
          'GEMINI_API_KEY is not configured on the server. Please add a valid key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      model?: unknown;
      profile?: unknown;
      context?: {
        businessGoal?: string;
        preferredTargetColumn?: string;
        focusObjectiveTitle?: string;
      };
    };

    const requestedModel =
      typeof body?.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : 'gemini-4-hydrogen';

    if (!body?.profile || typeof body.profile !== 'object') {
      res.status(400).json({
        code: 'INVALID_RESPONSE',
        error: 'Missing dataset profile payload.',
      });
      return;
    }

    const businessGoal = body.context?.businessGoal?.trim() || '';
    const preferredTarget = body.context?.preferredTargetColumn?.trim() || '';
    const focusObjective = body.context?.focusObjectiveTitle?.trim() || '';

    const promptSections: string[] = [
      'Analyze the following deterministic dataset profile and sample rows, and produce a comprehensive, dataset-specific analytical advisory JSON report tailored for MBA Finance students and business managers.',
    ];

    if (businessGoal || preferredTarget || focusObjective) {
      promptSections.push('USER ANALYTICAL CONTEXT:');
      if (businessGoal) promptSections.push(`- Business Goal: ${businessGoal}`);
      if (preferredTarget)
        promptSections.push(`- User-Selected Target Column: ${preferredTarget}`);
      if (focusObjective)
        promptSections.push(`- Primary Objective Focus: ${focusObjective}`);
      promptSections.push(
        'Prioritize objectives, algorithm rankings, preprocessing, and business insights aligned with this user context while still covering other viable opportunities.',
      );
    }

    promptSections.push(`DATASET PROFILE JSON:\n${JSON.stringify(body.profile)}`);
    const userPrompt = promptSections.join('\n\n');

    const maxAttempts = 3;
    let lastErrorStatus = 500;
    let lastErrorCode = 'INVALID_RESPONSE';
    let lastErrorMessage = 'Gemini returned an empty or malformed response.';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await client.models.generateContent({
          model: requestedModel,
          contents: userPrompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: GEMINI_ANALYSIS_RESPONSE_SCHEMA as unknown as Schema,
            ...(requestedModel === 'gemini-4-hydrogen' ||
            requestedModel === 'gemini-4-neon'
              ? {
                  thinkingConfig: {
                    thinkingLevel:
                      requestedModel === 'gemini-4-hydrogen'
                        ? ThinkingLevel.MEDIUM
                        : ThinkingLevel.HIGH,
                  },
                }
              : {}),
          },
        });

        const candidate = response.candidates?.[0];
        const finishReason = candidate?.finishReason
          ? String(candidate.finishReason).toUpperCase()
          : '';

        if (finishReason.includes('SAFETY')) {
          res.status(422).json({
            code: 'SAFETY_BLOCK',
            error:
              'Gemini blocked the output due to safety policies. Inspect sample values for sensitive strings and retry.',
          });
          return;
        }

        if (finishReason === 'MAX_TOKENS') {
          lastErrorStatus = 502;
          lastErrorCode = 'INVALID_RESPONSE';
          lastErrorMessage =
            'Gemini response was truncated before completing the JSON payload. Please retry.';
          if (attempt < maxAttempts) {
            await sleep(700 * Math.pow(2, attempt - 1));
            continue;
          }
          break;
        }

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          lastErrorStatus = 502;
          lastErrorCode = 'INVALID_RESPONSE';
          lastErrorMessage = 'Gemini returned an empty response body.';
          if (attempt < maxAttempts) {
            await sleep(700 * Math.pow(2, attempt - 1));
            continue;
          }
          break;
        }

        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(rawText);
        } catch {
          lastErrorStatus = 502;
          lastErrorCode = 'INVALID_RESPONSE';
          lastErrorMessage =
            'Gemini returned truncated or malformed JSON that failed to parse.';
          if (attempt < maxAttempts) {
            await sleep(700 * Math.pow(2, attempt - 1));
            continue;
          }
          break;
        }

        const validation = validateGeminiAnalysisResponse(parsedJson);
        if (!validation.valid) {
          lastErrorStatus = 502;
          lastErrorCode = 'INVALID_RESPONSE';
          lastErrorMessage = `Gemini JSON failed schema validation: ${validation.reason}`;
          if (attempt < maxAttempts) {
            await sleep(700 * Math.pow(2, attempt - 1));
            continue;
          }
          break;
        }

        res.json({ analysis: validation.data, model: requestedModel });
        return;
      } catch (err) {
        const classified = classifyGeminiApiError(err);
        lastErrorStatus = classified.status;
        lastErrorCode = classified.code;
        lastErrorMessage = classified.message;
        if (classified.retryable && attempt < maxAttempts) {
          await sleep(700 * Math.pow(2, attempt - 1));
          continue;
        }
        break;
      }
    }

    res.status(lastErrorStatus).json({
      code: lastErrorCode,
      error: lastErrorMessage,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI-Powered Data Analytics Advisor running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
