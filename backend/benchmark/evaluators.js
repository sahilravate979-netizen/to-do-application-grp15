/**
 * Objective Evaluation Engine for Gemini vs. Grok Benchmarking
 * Standardized scoring for Latency (seconds), Accuracy (0-100%), and Clarity (1-5 scale).
 */

class BenchmarkEvaluator {
  /**
   * Evaluate Accuracy of parsed query against ground-truth expected parameters.
   * Returns a score from 0% to 100% and detailed match feedback.
   */
  static evaluateParseAccuracy(parsedResult, expected) {
    if (!parsedResult || typeof parsedResult !== 'object') {
      return { score: 0, passed: false, details: 'Parsed result is null or not an object.' };
    }

    let score = 0;
    const checks = [];

    // 1. Target Task ID Match (40% weight)
    const taskMatched = Number(parsedResult.targetTaskId) === Number(expected.targetTaskId);
    if (taskMatched) {
      score += 40;
      checks.push('Target Task Matched (+40%)');
    } else {
      checks.push(`Target Task Mismatch (Got: ${parsedResult.targetTaskId}, Expected: ${expected.targetTaskId})`);
    }

    // 2. Action / Change Type Match (30% weight)
    const changeTypeMatched = String(parsedResult.changeType || '').toUpperCase() === String(expected.changeType || '').toUpperCase();
    if (changeTypeMatched) {
      score += 30;
      checks.push('Change Type Matched (+30%)');
    } else {
      checks.push(`Change Type Mismatch (Got: ${parsedResult.changeType}, Expected: ${expected.changeType})`);
    }

    // 3. Value Extraction Match (30% weight)
    let valueMatched = false;
    if (typeof expected.value === 'number') {
      valueMatched = Number(parsedResult.value) === Number(expected.value);
    } else {
      valueMatched = String(parsedResult.value || '').toLowerCase() === String(expected.value || '').toLowerCase();
    }

    if (valueMatched) {
      score += 30;
      checks.push('Value Matched (+30%)');
    } else {
      checks.push(`Value Mismatch (Got: ${parsedResult.value}, Expected: ${expected.value})`);
    }

    return {
      score,
      passed: score >= 70,
      details: checks.join('; ')
    };
  }

  /**
   * Evaluate Response Clarity on a standardized 1 to 5 scale using the exact same evaluation criteria.
   * 
   * Criteria:
   * +1: Structure & Schema Adherence (Valid JSON, all mandatory keys present).
   * +1: Executive Summary Quality (Substantive, clear, zero garbled text).
   * +1: Root-Cause Reasoning (Explains the dependency chain and why ripple effects occur).
   * +1: Actionable Mitigation Strategy (Provides feasible project recommendations).
   * +1: Conciseness & Precision (Professional tone, no hallucinations, unambiguous).
   */
  static evaluateClarity(explanationOutput) {
    if (!explanationOutput || typeof explanationOutput !== 'object') {
      return { score: 1.0, feedback: 'Invalid or empty output received.' };
    }

    let score = 0;
    const feedbackNotes = [];

    // Criteria 1: Schema Adherence & Key Completeness
    const hasKeys = explanationOutput.summary &&
                    explanationOutput.consequences &&
                    Array.isArray(explanationOutput.consequences) &&
                    explanationOutput.rootCauseAnalysis &&
                    explanationOutput.recommendations &&
                    Array.isArray(explanationOutput.recommendations);

    if (hasKeys) {
      score += 1.0;
      feedbackNotes.push('Schema compliant & complete (+1.0)');
    } else {
      feedbackNotes.push('Missing one or more required schema keys');
    }

    // Criteria 2: Executive Summary Quality
    const summary = String(explanationOutput.summary || '').trim();
    if (summary.length >= 25 && !summary.includes('undefined') && !summary.includes('null')) {
      score += 1.0;
      feedbackNotes.push('Substantive executive summary (+1.0)');
    } else {
      feedbackNotes.push('Vague or abbreviated summary');
    }

    // Criteria 3: Root-Cause Dependency Chain Explanation
    const rootCause = String(explanationOutput.rootCauseAnalysis || '').trim();
    if (rootCause.length >= 30 && (rootCause.toLowerCase().includes('depend') || rootCause.toLowerCase().includes('chain') || rootCause.toLowerCase().includes('path') || rootCause.toLowerCase().includes('task'))) {
      score += 1.0;
      feedbackNotes.push('Sound root-cause & dependency reasoning (+1.0)');
    } else {
      feedbackNotes.push('Weak or missing root-cause reasoning');
    }

    // Criteria 4: Actionable Recommendations
    const recs = explanationOutput.recommendations || [];
    const validRecs = recs.filter(r => r.title && r.description && r.feasibility);
    if (validRecs.length >= 1) {
      score += 1.0;
      feedbackNotes.push('Pragmatic mitigation alternatives provided (+1.0)');
    } else {
      feedbackNotes.push('Lacks structured mitigation advice');
    }

    // Criteria 5: Conciseness, Professional Tone & Absence of Artifacts
    const textDump = JSON.stringify(explanationOutput);
    const hasArtifacts = textDump.includes('```json') || textDump.includes('```') || textDump.includes('SYSTEM INSTRUCTION');
    if (!hasArtifacts && textDump.length < 3500) {
      score += 1.0;
      feedbackNotes.push('Clean, professional output without prompt leaks (+1.0)');
    } else {
      feedbackNotes.push('Contains formatting artifacts or excessive verbosity');
    }

    // Ensure score is clamped between 1.0 and 5.0
    const finalScore = Math.max(1.0, Math.min(5.0, score));

    return {
      score: finalScore,
      feedback: feedbackNotes.join('; ')
    };
  }
}

module.exports = BenchmarkEvaluator;
