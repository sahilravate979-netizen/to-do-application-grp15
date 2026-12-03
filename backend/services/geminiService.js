/**
 * Secure Google Gemini AI Service
 * Handles:
 * 1. Natural Language What-If Query parsing into deterministic simulation parameters.
 * 2. Structured AI explanation of deterministic scheduling results.
 * 3. Graceful fallback for offline, rate-limiting, or missing API key scenarios.
 */

require('dotenv').config();

class GeminiService {
  static getApiKey() {
    return process.env.GEMINI_API_KEY || '';
  }

  static getModel() {
    return process.env.GEMINI_MODEL || 'gemini-1.5-flash';
  }

  /**
   * Helper to invoke the Google Gemini REST API
   */
  static async callGemini(prompt, systemInstruction = '', responseSchema = null) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY_MISSING');
    }

    const model = this.getModel();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const contents = [];
    if (systemInstruction) {
      contents.push({
        role: 'user',
        parts: [{ text: `System Instruction: ${systemInstruction}\n\nTask: ${prompt}` }]
      });
    } else {
      contents.push({
        role: 'user',
        parts: [{ text: prompt }]
      });
    }

    const payload = {
      contents,
      generationConfig: {
        temperature: 0.2,
        topP: 0.8,
        topK: 40,
        maxOutputTokens: 1500
      }
    };

    if (responseSchema) {
      payload.generationConfig.responseMimeType = 'application/json';
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Gemini API Error (${response.status}):`, errorText);
      throw new Error(`Gemini API request failed with status ${response.status}`);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error('Empty response from Gemini API');
    }

    return text;
  }

  /**
   * Parses a natural language query into simulation parameters.
   * e.g. "What happens if I delay Database Design by 3 days?"
   */
  static async parseQuery(query, availableTasks = []) {
    if (!query || typeof query !== 'string' || !query.trim()) {
      throw new Error('Query string cannot be empty.');
    }

    // Try AI parsing first if API key is present
    if (this.getApiKey()) {
      try {
        const taskSummary = availableTasks.map(t => `ID ${t.id || t.task_id}: "${t.title}"`).join('\n');
        const prompt = `
You are an expert Project Management AI.
A user asked the following What-If scheduling question:
"${query}"

Available project tasks:
${taskSummary}

Convert this query into a strictly valid JSON object matching this schema:
{
  "targetTaskId": <number or null if unrecognized>,
  "targetTaskTitle": "<exact matched task title>",
  "changeType": "DELAY" | "MOVE_EARLIER" | "DURATION_CHANGE" | "STATUS_CHANGE" | "PRIORITY_CHANGE",
  "value": <number of days or status string like "Blocked" or "Completed" or priority string like "High">,
  "confidence": <number between 0 and 1>,
  "interpretation": "<brief explanation of what was understood>"
}
Only output the JSON object. Do not enclose in markdown blocks.`;

        const rawJson = await this.callGemini(prompt, 'You are a scheduling parser assistant.', true);
        const parsed = JSON.parse(rawJson.replace(/```json/g, '').replace(/```/g, '').trim());

        if (parsed.targetTaskId && availableTasks.some(t => Number(t.id || t.task_id) === Number(parsed.targetTaskId))) {
          return parsed;
        }
      } catch (err) {
        console.warn('Gemini query parsing failed or bypassed, falling back to deterministic keyword parser:', err.message);
      }
    }

    // Deterministic Rule-Based Fallback Parser
    return this.fallbackParseQuery(query, availableTasks);
  }

  /**
   * Deterministic rule-based query parser
   */
  static fallbackParseQuery(query, availableTasks = []) {
    const cleanQuery = query.toLowerCase();

    // 1. Detect target task by matching titles
    let matchedTask = null;
    let longestMatchLen = 0;

    for (const task of availableTasks) {
      const titleLower = task.title.toLowerCase();
      if (cleanQuery.includes(titleLower) && titleLower.length > longestMatchLen) {
        matchedTask = task;
        longestMatchLen = titleLower.length;
      }
    }

    if (!matchedTask && availableTasks.length > 0) {
      // Pick first task as default if user just said "delay by 3 days"
      matchedTask = availableTasks[0];
    }

    // 2. Extract number of days
    const numberMatch = cleanQuery.match(/(\d+)\s*(day|days|d)/i) || cleanQuery.match(/by\s*(\d+)/i);
    const days = numberMatch ? parseInt(numberMatch[1], 10) : 3;

    // 3. Detect change type
    let changeType = 'DELAY';
    let value = days;

    if (cleanQuery.includes('earlier') || cleanQuery.includes('advance') || cleanQuery.includes('speed up')) {
      changeType = 'MOVE_EARLIER';
      value = days;
    } else if (cleanQuery.includes('duration') || cleanQuery.includes('takes') || cleanQuery.includes('lengthen') || cleanQuery.includes('shorten')) {
      changeType = 'DURATION_CHANGE';
      value = days;
    } else if (cleanQuery.includes('block') || cleanQuery.includes('hold') || cleanQuery.includes('stuck')) {
      changeType = 'STATUS_CHANGE';
      value = 'Blocked';
    } else if (cleanQuery.includes('high priority') || cleanQuery.includes('priority')) {
      changeType = 'PRIORITY_CHANGE';
      value = cleanQuery.includes('high') ? 'High' : (cleanQuery.includes('low') ? 'Low' : 'Medium');
    }

    return {
      targetTaskId: matchedTask ? Number(matchedTask.id || matchedTask.task_id) : 1,
      targetTaskTitle: matchedTask ? matchedTask.title : 'Selected Task',
      changeType,
      value,
      confidence: matchedTask ? 0.95 : 0.6,
      interpretation: `Simulate ${changeType.toLowerCase().replace('_', ' ')} of "${matchedTask ? matchedTask.title : 'Task'}" by ${value} ${typeof value === 'number' ? 'days' : ''}.`
    };
  }

  /**
   * Generates a comprehensive AI explanation of deterministic simulation results.
   * Feeds Gemini ONLY actual calculated values; never asks Gemini to compute dates.
   */
  static async explainImpact(simulationResult) {
    const { scenario, baseline, simulated, impactAnalysis } = simulationResult;

    // Try Gemini AI if API Key is configured
    if (this.getApiKey()) {
      try {
        const prompt = `
You are a Senior Project Manager & Scheduling Architect.
You must explain the following deterministic scheduling simulation results to the project team.
Do NOT invent or guess any dates or numbers. Rely ONLY on the verified data provided below:

[SIMULATION SCENARIO]
- Action: ${scenario.changeType} on task "${scenario.targetTaskTitle}" by ${scenario.value}
- Description: ${scenario.description}

[CALCULATED PROJECT RESULTS]
- Baseline Project Completion Date: ${baseline.projectCompletionDate}
- Simulated Project Completion Date: ${simulated.projectCompletionDate}
- Total Overall Project Delay: ${impactAnalysis.totalProjectDelayDays} days
- Is Project Delayed?: ${impactAnalysis.isProjectDelayed}
- Total Affected Tasks: ${impactAnalysis.affectedTasksCount}
- Number of Dependent Tasks: ${impactAnalysis.dependentTasksCount}
- Critical Path Affected Tasks: ${impactAnalysis.criticalPathAffected.join(', ') || 'None'}

[AFFECTED TASKS BREAKDOWN]
${impactAnalysis.affectedTasks.map(t =>
  `- "${t.title}": Original [${t.originalStart} to ${t.originalEnd}] -> Simulated [${t.simulatedStart} to ${t.simulatedEnd}] (+${t.delayDays} days delay) | Deadline Violation: ${t.deadlineViolation ? `YES (Overdue by ${t.daysOverdue} days)` : 'NO'}`
).join('\n')}

[DEADLINE RISKS & BREACHES]
${impactAnalysis.deadlineRisks.length > 0
  ? impactAnalysis.deadlineRisks.map(r => `! "${r.title}": Projected End ${r.projectedEnd} vs Deadline ${r.deadline} (+${r.daysOverdue}d overdue) [Severity: ${r.severity}]`).join('\n')
  : 'None. All tasks remain within their stated deadlines.'}

Provide your explanation in JSON format matching this exact schema:
{
  "summary": "<2-3 sentence executive summary of the scheduling impact>",
  "riskLevel": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
  "consequences": [
    "<bullet point explaining key delay impact>",
    "<bullet point explaining deadline risk or downstream effect>"
  ],
  "rootCauseAnalysis": "<Clear explanation of why these specific tasks were impacted through the dependency chain>",
  "recommendations": [
    {
      "title": "<Short recommendation title>",
      "description": "<Actionable scheduling advice, e.g. crashing, fast-tracking, or re-sequencing>",
      "feasibility": "High" | "Medium" | "Low"
    }
  ]
}
Only output the valid JSON. No conversational text.`;

        const rawJson = await this.callGemini(prompt, 'You are an expert project management scheduling AI.', true);
        const parsed = JSON.parse(rawJson.replace(/```json/g, '').replace(/```/g, '').trim());

        return {
          aiGenerated: true,
          model: this.getModel(),
          ...parsed
        };
      } catch (err) {
        console.warn('Gemini AI explanation failed, using deterministic fallback narrative:', err.message);
      }
    }

    // High quality Deterministic Fallback Explanation
    return this.fallbackExplainImpact(simulationResult);
  }

  /**
   * Deterministic explanation generator if Gemini API is offline or key is unconfigured.
   */
  static fallbackExplainImpact(simulationResult) {
    const { scenario, baseline, simulated, impactAnalysis } = simulationResult;
    const isDelayed = impactAnalysis.isProjectDelayed;
    const delayDays = impactAnalysis.totalProjectDelayDays;
    const violations = impactAnalysis.deadlineRisks || [];
    const affected = impactAnalysis.affectedTasks || [];

    let riskLevel = 'LOW';
    if (violations.some(v => v.severity === 'CRITICAL') || delayDays >= 3) {
      riskLevel = 'CRITICAL';
    } else if (violations.length > 0 || delayDays > 0) {
      riskLevel = 'HIGH';
    } else if (affected.length > 0) {
      riskLevel = 'MEDIUM';
    }

    const summary = isDelayed
      ? `Simulating ${scenario.changeType.toLowerCase()} on "${scenario.targetTaskTitle}" by ${scenario.value} causes a ${delayDays}-day slip in overall project delivery, moving completion from ${baseline.projectCompletionDate} to ${simulated.projectCompletionDate}. A total of ${impactAnalysis.affectedTasksCount} task(s) are impacted along the dependency chain.`
      : `Simulating ${scenario.changeType.toLowerCase()} on "${scenario.targetTaskTitle}" does not delay the final project milestone (${baseline.projectCompletionDate}). The project absorbs the change within available schedule slack.`;

    const consequences = [];
    if (violations.length > 0) {
      violations.forEach(v => {
        consequences.push(`Task "${v.title}" breaches its deadline by ${v.daysOverdue} day(s), finishing on ${v.projectedEnd} instead of ${v.deadline}.`);
      });
    }

    affected.filter(t => !t.isTarget).forEach(t => {
      consequences.push(`Downstream task "${t.title}" is pushed back by ${t.delayDays} day(s) due to predecessor dependency constraints.`);
    });

    if (consequences.length === 0) {
      consequences.push('All downstream tasks can proceed within normal scheduled parameters.');
    }

    const rootCauseAnalysis = impactAnalysis.dependentTasksCount > 0
      ? `Task "${scenario.targetTaskTitle}" has ${impactAnalysis.dependentTasksCount} downstream dependent task(s). Because of Finish-to-Start (FS) relationships, any date shifts directly push the earliest start dates of successor tasks unless buffered by slack.`
      : `Task "${scenario.targetTaskTitle}" is an independent leaf or endpoint task with no direct successors.`;

    const recommendations = [];
    if (violations.length > 0) {
      recommendations.push({
        title: 'Fast-Track Critical Successors',
        description: 'Explore overlapping the delayed task with its successors using partial deliverables instead of a strict Finish-to-Start handoff.',
        feasibility: 'High'
      });
      recommendations.push({
        title: 'Buffer Compression / Scope Adjustment',
        description: `Negotiate a ${delayDays}-day extension on the final submission milestone or compress QA/testing buffers.`,
        feasibility: 'Medium'
      });
    } else {
      recommendations.push({
        title: 'Proceed with Schedule Buffer',
        description: 'The schedule possesses sufficient slack. You can safely absorb this variance without compromising project deadlines.',
        feasibility: 'High'
      });
    }

    return {
      aiGenerated: false,
      model: 'Deterministic Rule Engine (Gemini API Fallback)',
      summary,
      riskLevel,
      consequences,
      rootCauseAnalysis,
      recommendations
    };
  }
}

module.exports = GeminiService;

