import { ALGORITHMS_HONESTY_DISCLAIMER } from './constants';
import type { DatasetProfile, GeminiAnalysisResponse } from '../types';

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function triggerFileDownload(
  content: string,
  fileName: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportReportAsJson(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResponse | null,
): void {
  const payload = {
    generatedAt: new Date().toISOString(),
    disclaimer: ALGORITHMS_HONESTY_DISCLAIMER,
    datasetProfile: {
      ...profile,
      sampleRowsCount: profile.sampleRows.length,
      sampleRows: undefined,
    },
    aiAnalysis: analysis,
  };
  const safeBase = profile.fileName.replace(/\.[^.]+$/, '') || 'dataset';
  triggerFileDownload(
    JSON.stringify(payload, null, 2),
    `${safeBase}_analytics_report.json`,
    'application/json;charset=utf-8',
  );
}

export function generateMarkdownReport(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResponse | null,
): string {
  const lines: string[] = [];
  lines.push(`# AI-Powered Data Analytics Advisory Report`);
  lines.push(`**Dataset:** ${profile.fileName}`);
  lines.push(`**File Size:** ${(profile.fileSizeBytes / 1024).toFixed(1)} KB`);
  lines.push(`**Generated:** ${new Date().toLocaleString()}`);
  lines.push('');
  lines.push(`> **Disclaimer:** ${ALGORITHMS_HONESTY_DISCLAIMER}`);
  lines.push('');

  lines.push(`## 1. Local Dataset Profile`);
  lines.push(
    `- **Rows:** ${profile.totalRows.toLocaleString()}${profile.isSampled ? ` (profiled random sample of ${profile.profiledRows.toLocaleString()})` : ''}`,
  );
  lines.push(`- **Columns:** ${profile.totalColumns}`);
  lines.push(
    `- **Missing Cells:** ${profile.totalMissingCells.toLocaleString()} (${profile.totalMissingPct}%)`,
  );
  lines.push(
    `- **Duplicate Rows:** ${profile.duplicateRowCount.toLocaleString()} (${profile.duplicateRowPct}%)`,
  );
  lines.push(`- **Local Data Quality Score:** ${profile.localQualityScore}/100`);
  lines.push(`- **Quality Score Formula:** \`${profile.qualityScoreBreakdown.formulaText}\``);
  lines.push('');

  lines.push(`### Column Summary`);
  lines.push(`| Column | Type | Missing % | Unique | Key Stats |`);
  lines.push(`| --- | --- | ---: | ---: | --- |`);
  for (const col of profile.columns) {
    let statsStr = '';
    if (col.numeric) {
      statsStr = `min=${col.numeric.min}, median=${col.numeric.median}, max=${col.numeric.max}, skew=${col.numeric.skewness}`;
    } else if (col.categorical) {
      statsStr = `top="${col.categorical.topValues[0]?.value ?? '-'}" (${col.categorical.topValues[0]?.percentage ?? 0}%)`;
    } else if (col.datetime) {
      statsStr = `${col.datetime.min} to ${col.datetime.max} (${col.datetime.inferredFrequency})`;
    } else if (col.text) {
      statsStr = `avgLen=${col.text.avgLength} chars`;
    }
    lines.push(
      `| ${col.name} | ${col.inferredType}${col.isMixedType ? ' (mixed)' : ''} | ${col.missingPct}% | ${col.uniqueCount} | ${statsStr} |`,
    );
  }
  lines.push('');

  if (profile.qualityIssues.length > 0) {
    lines.push(`### Data Quality Findings`);
    for (const issue of profile.qualityIssues) {
      lines.push(
        `- **[${issue.severity}] ${issue.title}** (${issue.metric}) — Columns: ${issue.affectedColumns.join(', ')}. ${issue.description} *Recommended Fix:* ${issue.recommendation}`,
      );
    }
    lines.push('');
  }

  if (!analysis) {
    lines.push(`*AI analysis has not been executed yet for this dataset.*`);
    return lines.join('\n');
  }

  lines.push(`## 2. Executive AI Summary`);
  lines.push(`- **Domain Guess:** ${analysis.datasetSummary.domainGuess}`);
  lines.push(`- **Row Representation:** ${analysis.datasetSummary.rowRepresentation}`);
  lines.push(`- **AI Readiness Score:** ${analysis.datasetSummary.readinessScore}/100`);
  lines.push(`- **Reasoning:** ${analysis.datasetSummary.readinessReasoning}`);
  lines.push('');

  lines.push(`## 3. Analytical Objectives`);
  for (const obj of analysis.analyticalObjectives) {
    lines.push(
      `### ${obj.title} (${obj.type} · Priority: ${obj.priority} · Feasibility: ${obj.feasibilityScore}/100)`,
    );
    lines.push(`- **Business Question:** ${obj.businessQuestion}`);
    lines.push(`- **Description:** ${obj.description}`);
    lines.push(`- **Target Variable:** ${obj.targetVariable ?? 'None (Unsupervised)'}`);
    lines.push(`- **Input Features:** ${obj.inputFeatures.join(', ')}`);
    if (obj.excludedFeatures.length > 0) {
      lines.push(
        `- **Excluded Features:** ${obj.excludedFeatures.map((e) => `${e.column} (${e.reason})`).join('; ')}`,
      );
    }
    lines.push(`- **Data Preparation Requirements:** ${obj.dataPreparationRequirements}`);
    lines.push('');
  }

  lines.push(`## 4. Ranked Algorithm Recommendations`);
  lines.push(`> **Note:** ${ALGORITHMS_HONESTY_DISCLAIMER}`);
  lines.push('');
  for (const group of analysis.algorithmRecommendations) {
    lines.push(`### Objective: ${group.objectiveTitle}`);
    lines.push(`- **Best Pick:** ${group.bestAlgorithm.name}`);
    lines.push(`- **Justification:** ${group.bestAlgorithm.detailedJustification}`);
    lines.push(`- **vs. Runner-Up:** ${group.bestAlgorithm.comparisonAgainstRunnerUp}`);
    lines.push('');
    for (const alg of group.rankedAlgorithms) {
      lines.push(
        `${alg.rank}. **${alg.name}** (${alg.family}) — Suitability (fit), not accuracy: ${alg.suitabilityScore}/100 · Complexity: ${alg.trainingComplexity}`,
      );
      lines.push(`   - *Fit Justification:* ${alg.justification}`);
      lines.push(`   - *Data Prep Needed:* ${alg.dataPreparationNeeded}`);
      lines.push(`   - *Hyperparameters:* ${alg.keyHyperparameters.join(', ')}`);
      lines.push(`   - *Evaluation Metrics (to test):* ${alg.evaluationMetrics.join(', ')}`);
      lines.push(`   - *Qualitative Expectation:* ${alg.expectedPerformance}`);
    }
    lines.push('');
  }

  lines.push(`## 5. Statistical Techniques`);
  for (const tech of analysis.statisticalTechniques) {
    lines.push(
      `- **${tech.name}** (${tech.category}) on \`${tech.applicableColumns.join(', ')}\`: ${tech.plainLanguageExplanation} Why relevant: ${tech.whyRelevant} Reveals: ${tech.whatItReveals}`,
    );
  }
  lines.push('');

  lines.push(`## 6. Preprocessing & Validation Plan`);
  for (const step of analysis.preprocessingPlan) {
    lines.push(
      `${step.stepNumber}. **${step.stage}** [${step.columns.join(', ')}]: ${step.method} — ${step.rationale}`,
    );
  }
  lines.push('');
  lines.push(`- **CV Scheme:** ${analysis.validationStrategy.crossValidationScheme}`);
  lines.push(`- **Split Rationale:** ${analysis.validationStrategy.splitRationale}`);
  lines.push(`- **Primary Metrics:** ${analysis.validationStrategy.primaryMetrics.join(', ')}`);
  lines.push(`- **Baseline Model:** ${analysis.validationStrategy.baselineModel}`);
  lines.push(`- **Leakage Safeguards:** ${analysis.validationStrategy.leakageSafeguards.join('; ')}`);
  lines.push('');

  lines.push(`## 7. Business Insights & Functional Applications`);
  for (const app of analysis.businessInsights) {
    lines.push(
      `### ${app.useCase} (Qualitative Value: ${app.estimatedBusinessValue})`,
    );
    lines.push(`- **KPIs Affected:** ${app.kpisAffected.join(', ')}`);
    lines.push(`- **Expected Outcomes:** ${app.expectedOutcomes}`);
    lines.push(`- **How Managers Use Findings:** ${app.howManagersUseFindings}`);
    const funcs = Object.entries(app.functionalExamples || {}).filter(
      ([, v]) => typeof v === 'string' && v.trim().length > 0,
    );
    for (const [dept, txt] of funcs) {
      lines.push(`- **${dept.toUpperCase()} Example:** ${txt}`);
    }
    lines.push('');
  }

  lines.push(`## 8. Limitations & Risks`);
  const lr = analysis.limitationsAndRisks;
  lines.push(`- **Data Limitations:** ${lr.dataLimitations.join('; ')}`);
  lines.push(`- **Model Risks:** ${lr.modelRisks.join('; ')}`);
  lines.push(`- **Bias & Fairness:** ${lr.biasAndFairness.join('; ')}`);
  lines.push(`- **Privacy:** ${lr.privacyConcerns.join('; ')}`);
  lines.push(`- **Overfitting & Causality:** ${lr.overfittingAndCausality.join('; ')}`);
  lines.push(`- **Key Assumptions:** ${lr.keyAssumptions.join('; ')}`);
  lines.push('');

  lines.push(`## 9. Prioritized Next Steps`);
  for (const step of analysis.nextSteps) {
    lines.push(
      `${step.priority}. **${step.action}** (${step.ownerRole} · ${step.expectedEffort}) -> ${step.outcome}`,
    );
  }

  return lines.join('\n');
}

export function exportReportAsMarkdown(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResponse | null,
): void {
  const md = generateMarkdownReport(profile, analysis);
  const safeBase = profile.fileName.replace(/\.[^.]+$/, '') || 'dataset';
  triggerFileDownload(
    md,
    `${safeBase}_analytics_report.md`,
    'text/markdown;charset=utf-8',
  );
}
