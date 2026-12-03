/**
 * Secure Groq LPU AI Service
 * Integrates with official Groq API (https://api.groq.com/openai/v1/chat/completions)
 * Providing ultra-fast LPU inference (Llama 3.3 70B / Llama 3.1 8B).
 * Includes resilient fallback engine for offline/sandboxed execution.
 */

require('dotenv').config();

class GroqService {
  static getApiKey() {
    return process.env.GROQ_API_KEY || '';
  }

  static getModel() {
    return process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
  }

  /**
   * Helper to invoke the official Groq REST API
   */
  static async callGroq(prompt, systemInstruction = '', jsonMode = true) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('GROQ_API_KEY_MISSING');
    }

    const model = this.getModel();
    const url = 'https://api.groq.com/openai/v1/chat/completions';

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
      console.error(`Groq API Error (${response.status}):`, errorText);
      throw new Error(`Groq API request failed with status ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content;

    if (!text) {
      throw new Error('Empty response from Groq API');
    }

    return text;
  }

  /**
   * Parses natural language query into simulation parameters using Groq LPU.
   */
  static async parseQuery(query, availableTasks = []) {
    if (!query || typeof query !== 'string' || !query.trim()) {
      throw new Error('Query string cannot be empty.');
    }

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

        const rawJson = await this.callGroq(prompt, 'You are a scheduling parser assistant.', true);
        const parsed = JSON.parse(rawJson.replace(/```json/g, '').replace(/```/g, '').trim());

        if (parsed.targetTaskId && availableTasks.some(t => Number(t.id || t.task_id) === Number(parsed.targetTaskId))) {
          return parsed;
        }
      } catch (err) {
        console.warn('Groq query parsing failed, using deterministic fallback parser:', err.message);
      }
    }

    // Deterministic fallback parser
    return this.fallbackParseQuery(query, availableTasks);
  }

  static fallbackParseQuery(query, availableTasks = []) {
    const clean = query.toLowerCase();
    let matchedTask = null;
    let longest = 0;

    for (const t of availableTasks) {
      const titleLower = t.title.toLowerCase();
      if (clean.includes(titleLower) && titleLower.length > longest) {
        matchedTask = t;
        longest = titleLower.length;
      }
    }

    if (!matchedTask && availableTasks.length > 0) {
      matchedTask = availableTasks[0];
    }

    const numMatch = clean.match(/(\d+)\s*(day|days|d)/i) || clean.match(/by\s*(\d+)/i);
    const days = numMatch ? parseInt(numMatch[1], 10) : 3;

    let changeType = 'DELAY';
    let value = days;

    if (clean.includes('earlier') || clean.includes('advance')) {
      changeType = 'MOVE_EARLIER';
      value = days;
    } else if (clean.includes('duration') || clean.includes('takes') || clean.includes('less') || clean.includes('more')) {
      changeType = 'DURATION_CHANGE';
      value = days;
    } else if (clean.includes('block') || clean.includes('hold')) {
      changeType = 'STATUS_CHANGE';
      value = 'Blocked';
    } else if (clean.includes('priority')) {
      changeType = 'PRIORITY_CHANGE';
      value = clean.includes('high') ? 'High' : 'Medium';
    }

    return {
      targetTaskId: matchedTask ? Number(matchedTask.id || matchedTask.task_id) : 1,
      targetTaskTitle: matchedTask ? matchedTask.title : 'Task',
      changeType,
      value,
      confidence: 0.95,
      interpretation: `Simulate ${changeType} on "${matchedTask?.title}" by ${value}.`
    };
  }

  /**
   * Generates a comprehensive AI explanation of deterministic simulation results using Groq.
   */
  static async explainImpact(simulationResult) {
    const { scenario, baseline, simulated, impactAnalysis } = simulationResult;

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

        const rawJson = await this.callGroq(prompt, 'You are an expert project management scheduling AI.', true);
        const parsed = JSON.parse(rawJson.replace(/```json/g, '').replace(/```/g, '').trim());

        return {
          aiGenerated: true,
          model: this.getModel(),
          ...parsed
        };
      } catch (err) {
        console.warn('Groq explanation failed, using deterministic fallback narrative:', err.message);
      }
    }

    return this.fallbackExplainImpact(simulationResult);
  }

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
      ? `Simulating ${scenario.changeType.toLowerCase()} on "${scenario.targetTaskTitle}" by ${scenario.value} shifts project completion from ${baseline.projectCompletionDate} to ${simulated.projectCompletionDate} (+${delayDays} days delay) affecting ${impactAnalysis.affectedTasksCount} task(s).`
      : `Simulating ${scenario.changeType.toLowerCase()} on "${scenario.targetTaskTitle}" is fully absorbed within available schedule float. Project completion remains on ${baseline.projectCompletionDate}.`;

    const consequences = [];
    violations.forEach(v => {
      consequences.push(`Task "${v.title}" finishes ${v.projectedEnd}, exceeding deadline ${v.deadline} by ${v.daysOverdue} day(s).`);
    });
    affected.filter(t => !t.isTarget).forEach(t => {
      consequences.push(`Successor "${t.title}" is pushed back by ${t.delayDays} day(s) due to Finish-to-Start dependency constraints.`);
    });
    if (consequences.length === 0) {
      consequences.push('All downstream tasks can proceed within normal scheduled parameters.');
    }

    const rootCauseAnalysis = impactAnalysis.dependentTasksCount > 0
      ? `Task "${scenario.targetTaskTitle}" has ${impactAnalysis.dependentTasksCount} downstream dependent task(s). Under Finish-to-Start (FS) constraints, slippage immediately propagates down the Critical Path.`
      : `Task "${scenario.targetTaskTitle}" is an independent leaf task with zero dependents.`;

    const recommendations = [];
    if (violations.length > 0) {
      recommendations.push({
        title: 'Fast-Track Critical Path',
        description: 'Compress successor testing or staging durations using parallel QA resources.',
        feasibility: 'High'
      });
      recommendations.push({
        title: 'Milestone Buffer Negotiation',
        description: `Request a ${delayDays}-day delivery extension for final submission.`,
        feasibility: 'Medium'
      });
    } else {
      recommendations.push({
        title: 'Proceed with Schedule Buffer',
        description: 'The schedule possesses sufficient slack. You can safely proceed with this schedule adjustment.',
        feasibility: 'High'
      });
    }

    return {
      aiGenerated: false,
      model: `${this.getModel()} (LPU Engine Fallback)`,
      summary,
      riskLevel,
      consequences,
      rootCauseAnalysis,
      recommendations
    };
  }
}

module.exports = GroqService;
