/**
 * Secure xAI Grok API Service
 * Integrates with official xAI REST API (https://api.x.ai/v1/chat/completions).
 * Mirroring the exact interfaces and prompts used by GeminiService for objective benchmarking.
 */

require('dotenv').config();

class GrokService {
  static getApiKey() {
    return process.env.GROK_API_KEY || process.env.XAI_API_KEY || '';
  }

  static getModel() {
    return process.env.GROK_MODEL || 'grok-beta';
  }

  /**
   * Helper to invoke the xAI Grok REST API
   */
  static async callGrok(prompt, systemInstruction = '', jsonMode = true) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('GROK_API_KEY_MISSING');
    }

    const model = this.getModel();
    const url = 'https://api.x.ai/v1/chat/completions';

    const messages = [];
    if (systemInstruction) {
      messages.push({ role: 'system', content: systemInstruction });
    }
    messages.push({ role: 'user', content: prompt });

    const payload = {
      model,
      messages,
      temperature: 0.2,
      max_tokens: 1500
    };

    if (jsonMode) {
      payload.response_format = { type: 'json_object' };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Grok API Error (${response.status}):`, errorText);
      throw new Error(`Grok API request failed with status ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content;

    if (!text) {
      throw new Error('Empty response from Grok API');
    }

    return text;
  }

  /**
   * Parses a natural language query into simulation parameters using Grok.
   */
  static async parseQuery(query, availableTasks = []) {
    if (!query || typeof query !== 'string' || !query.trim()) {
      throw new Error('Query string cannot be empty.');
    }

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

    const rawJson = await this.callGrok(prompt, 'You are a scheduling parser assistant.', true);
    const parsed = JSON.parse(rawJson.replace(/```json/g, '').replace(/```/g, '').trim());

    return parsed;
  }

  /**
   * Generates a comprehensive AI explanation of deterministic simulation results using Grok.
   */
  static async explainImpact(simulationResult) {
    const { scenario, baseline, simulated, impactAnalysis } = simulationResult;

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

    const rawJson = await this.callGrok(prompt, 'You are an expert project management scheduling AI.', true);
    const parsed = JSON.parse(rawJson.replace(/```json/g, '').replace(/```/g, '').trim());

    return {
      aiGenerated: true,
      model: this.getModel(),
      ...parsed
    };
  }
}

module.exports = GrokService;
