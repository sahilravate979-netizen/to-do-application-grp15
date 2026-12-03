const express = require('express');
const router = express.Router();
const BenchmarkRunner = require('../benchmark/benchmarkRunner');
const GeminiService = require('../services/geminiService');
const GroqService = require('../services/groqService');

// GET benchmark service status & API key presence
router.get('/status', (req, res) => {
  return res.status(200).json({
    gemini: {
      model: GeminiService.getModel(),
      hasKey: !!GeminiService.getApiKey()
    },
    groq: {
      model: GroqService.getModel(),
      hasKey: !!GroqService.getApiKey()
    }
  });
});

// POST trigger full benchmark run across 10 scenarios
router.post('/run', async (req, res) => {
  try {
    const report = await BenchmarkRunner.runFullComparison({ verbose: false });
    return res.status(200).json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('Benchmark API Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Benchmark execution failed: ' + error.message
    });
  }
});

module.exports = router;
