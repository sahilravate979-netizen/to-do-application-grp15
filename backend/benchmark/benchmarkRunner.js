/**
 * Core Benchmark Runner
 * Runs identical tests on Google Gemini API and Groq LPU API across all 10 task-impact scenarios.
 */

const { performance } = require('perf_hooks');
const { benchmarkScenarios } = require('./scenarios');
const BenchmarkEvaluator = require('./evaluators');
const SchedulingEngine = require('../services/schedulingEngine');
const GeminiService = require('../services/geminiService');
const GroqService = require('../services/groqService');

class BenchmarkRunner {
  static async runFullComparison(options = {}) {
    const { verbose = false } = options;
    console.log('========================================================================');
    console.log('    AI TASK IMPACT SIMULATOR: GEMINI API VS. GROQ API BENCHMARK         ');
    console.log('========================================================================\n');

    const geminiStats = {
      model: GeminiService.getModel(),
      hasKey: !!GeminiService.getApiKey(),
      successfulRequests: 0,
      failedRequests: 0,
      invalidResponses: 0,
      totalResponseTimeSec: 0,
      totalAccuracyScore: 0,
      totalClarityScore: 0,
      testRuns: 0,
      scenarioResults: []
    };

    const groqStats = {
      model: GroqService.getModel(),
      hasKey: !!GroqService.getApiKey(),
      successfulRequests: 0,
      failedRequests: 0,
      invalidResponses: 0,
      totalResponseTimeSec: 0,
      totalAccuracyScore: 0,
      totalClarityScore: 0,
      testRuns: 0,
      scenarioResults: []
    };

    console.log(`[Config] Gemini Model: ${geminiStats.model} (API Key Configured: ${geminiStats.hasKey})`);
    console.log(`[Config] Groq Model:   ${groqStats.model} (API Key Configured: ${groqStats.hasKey})\n`);

    for (const scenario of benchmarkScenarios) {
      console.log(`--- Running Scenario ${scenario.id}/${benchmarkScenarios.length}: "${scenario.name}" ---`);

      // 1. Run Gemini Evaluation
      const geminiResult = await this.evaluateModel('Gemini', GeminiService, scenario, verbose);
      this.accumulateStats(geminiStats, geminiResult);

      // 2. Run Groq Evaluation
      const groqResult = await this.evaluateModel('Groq', GroqService, scenario, verbose);
      this.accumulateStats(groqStats, groqResult);

      console.log(`  > Gemini: ${geminiResult.status} | Latency: ${geminiResult.totalTimeSec.toFixed(3)}s | Acc: ${geminiResult.accuracy}% | Clarity: ${geminiResult.clarity}/5`);
      console.log(`  > Groq:   ${groqResult.status} | Latency: ${groqResult.totalTimeSec.toFixed(3)}s | Acc: ${groqResult.accuracy}% | Clarity: ${groqResult.clarity}/5\n`);
    }

    // Generate comparison tables and synthesis
    const report = this.generateSummaryReport(geminiStats, groqStats);
    return report;
  }

  static async evaluateModel(modelName, serviceClass, scenario, verbose) {
    const result = {
      modelName,
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      status: 'SUCCESS',
      parseTimeSec: 0,
      explainTimeSec: 0,
      totalTimeSec: 0,
      accuracy: 0,
      clarity: 1.0,
      error: null
    };

    // Step A: Natural Language Query Parsing
    let parsedParams = null;
    try {
      const t0 = performance.now();
      parsedParams = await serviceClass.parseQuery(scenario.query, scenario.tasks);
      const t1 = performance.now();
      result.parseTimeSec = (t1 - t0) / 1000;

      const accEval = BenchmarkEvaluator.evaluateParseAccuracy(parsedParams, scenario.expected);
      result.accuracy = accEval.score;
    } catch (err) {
      result.status = err.message.includes('API_KEY_MISSING') ? 'FAILED (NO_API_KEY)' : 'FAILED';
      result.error = err.message;
      return result;
    }

    // Step B: Deterministic CPM Scheduling Calculation (Verified Backend Math)
    let simulationResult = null;
    try {
      simulationResult = SchedulingEngine.simulate(scenario.tasks, scenario.dependencies, {
        targetTaskId: parsedParams.targetTaskId || scenario.expected.targetTaskId,
        changeType: parsedParams.changeType || scenario.expected.changeType,
        value: parsedParams.value || scenario.expected.value,
        description: scenario.name
      });
    } catch (err) {
      result.status = 'FAILED (SIM_ERROR)';
      result.error = err.message;
      return result;
    }

    // Step C: Impact Explanation Generation
    try {
      const t2 = performance.now();
      const explanation = await serviceClass.explainImpact(simulationResult);
      const t3 = performance.now();
      result.explainTimeSec = (t3 - t2) / 1000;
      result.totalTimeSec = result.parseTimeSec + result.explainTimeSec;

      const clarityEval = BenchmarkEvaluator.evaluateClarity(explanation);
      result.clarity = clarityEval.score;

      if (!explanation.summary || !explanation.rootCauseAnalysis) {
        result.status = 'INVALID_RESPONSE';
      }
    } catch (err) {
      result.status = err.message.includes('API_KEY_MISSING') ? 'FAILED (NO_API_KEY)' : 'FAILED';
      result.error = err.message;
      return result;
    }

    return result;
  }

  static accumulateStats(stats, result) {
    stats.testRuns++;
    stats.scenarioResults.push(result);

    if (result.status === 'SUCCESS') {
      stats.successfulRequests++;
      stats.totalResponseTimeSec += result.totalTimeSec;
      stats.totalAccuracyScore += result.accuracy;
      stats.totalClarityScore += result.clarity;
    } else if (result.status === 'INVALID_RESPONSE') {
      stats.invalidResponses++;
      stats.totalAccuracyScore += result.accuracy;
      stats.totalClarityScore += result.clarity;
    } else {
      stats.failedRequests++;
    }
  }

  static generateSummaryReport(geminiStats, groqStats) {
    const geminiSuccessCount = Math.max(1, geminiStats.successfulRequests + geminiStats.invalidResponses);
    const groqSuccessCount = Math.max(1, groqStats.successfulRequests + groqStats.invalidResponses);

    const geminiAvgLatency = geminiStats.successfulRequests > 0 ? (geminiStats.totalResponseTimeSec / geminiStats.successfulRequests).toFixed(3) : 'N/A';
    const groqAvgLatency = groqStats.successfulRequests > 0 ? (groqStats.totalResponseTimeSec / groqStats.successfulRequests).toFixed(3) : 'N/A';

    const geminiAvgAccuracy = (geminiStats.totalAccuracyScore / geminiSuccessCount).toFixed(1);
    const groqAvgAccuracy = (groqStats.totalAccuracyScore / groqSuccessCount).toFixed(1);

    const geminiAvgClarity = (geminiStats.totalClarityScore / geminiSuccessCount).toFixed(2);
    const groqAvgClarity = (groqStats.totalClarityScore / groqSuccessCount).toFixed(2);

    return {
      gemini: {
        ...geminiStats,
        avgLatencySec: geminiAvgLatency,
        avgAccuracyPercent: geminiAvgAccuracy,
        avgClarity: geminiAvgClarity
      },
      groq: {
        ...groqStats,
        avgLatencySec: groqAvgLatency,
        avgAccuracyPercent: groqAvgAccuracy,
        avgClarity: groqAvgClarity
      }
    };
  }
}

module.exports = BenchmarkRunner;
