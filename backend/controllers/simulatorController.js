const db = require('../config/db');
const SchedulingEngine = require('../services/schedulingEngine');
const GeminiService = require('../services/geminiService');

// 1. RUN WHAT-IF SIMULATION (PURE IN-MEMORY DETERMINISTIC ENGINE)
const runSimulation = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const { scenario, projectName } = req.body;

    if (!scenario || !scenario.targetTaskId) {
      return res.status(400).json({
        success: false,
        message: 'Simulation scenario and targetTaskId are required.'
      });
    }

    // Fetch user tasks
    let [tasks] = await db.execute(
      `SELECT task_id, task_id AS id, user_id, title, description, status, priority,
              deadline, start_date, duration_days, project_name
       FROM tasks WHERE user_id = ?`,
      [userId]
    );

    if (projectName) {
      tasks = tasks.filter(t => t.project_name === projectName);
    }

    if (tasks.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No tasks found to simulate.'
      });
    }

    // Fetch dependencies
    const [dependencies] = await db.execute(`SELECT * FROM task_dependencies`);

    // Run pure deterministic scheduling calculation
    const simulationResult = SchedulingEngine.simulate(tasks, dependencies, scenario);

    return res.status(200).json({
      success: true,
      data: simulationResult
    });
  } catch (error) {
    console.error('Simulation Error:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Error running simulation'
    });
  }
};

// 2. PARSE NATURAL LANGUAGE QUERY WITH GEMINI
const parseQuery = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const { query } = req.body;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Query string is required.'
      });
    }

    const [tasks] = await db.execute(
      `SELECT task_id, task_id AS id, title FROM tasks WHERE user_id = ?`,
      [userId]
    );

    const parsed = await GeminiService.parseQuery(query, tasks);

    return res.status(200).json({
      success: true,
      data: parsed
    });
  } catch (error) {
    console.error('Parse Query Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to parse natural language query'
    });
  }
};

// 3. EXPLAIN SIMULATION WITH GEMINI
const explainSimulation = async (req, res) => {
  try {
    const { simulationResult } = req.body;

    if (!simulationResult || !simulationResult.scenario || !simulationResult.simulated) {
      return res.status(400).json({
        success: false,
        message: 'Valid deterministic simulation result is required for AI explanation.'
      });
    }

    const explanation = await GeminiService.explainImpact(simulationResult);

    return res.status(200).json({
      success: true,
      data: explanation
    });
  } catch (error) {
    console.error('Explain Simulation Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate AI explanation'
    });
  }
};

// 4. COMPARE MULTIPLE SCENARIOS
const compareScenarios = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const { scenarios, projectName } = req.body;

    if (!Array.isArray(scenarios) || scenarios.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Array of scenarios is required.'
      });
    }

    let [tasks] = await db.execute(
      `SELECT task_id, task_id AS id, user_id, title, description, status, priority,
              deadline, start_date, duration_days, project_name
       FROM tasks WHERE user_id = ?`,
      [userId]
    );

    if (projectName) {
      tasks = tasks.filter(t => t.project_name === projectName);
    }

    const [dependencies] = await db.execute(`SELECT * FROM task_dependencies`);

    const comparison = SchedulingEngine.compareScenarios(tasks, dependencies, scenarios);

    return res.status(200).json({
      success: true,
      data: comparison
    });
  } catch (error) {
    console.error('Compare Scenarios Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to compare scenarios'
    });
  }
};

// 5. APPLY APPROVED SCHEDULE (USER CONFIRMATION REQUIRED)
const applySimulation = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const { updatedTasks, confirmation } = req.body;

    if (!confirmation) {
      return res.status(400).json({
        success: false,
        message: 'Explicit user confirmation is required to apply schedule changes to the database.'
      });
    }

    if (!Array.isArray(updatedTasks) || updatedTasks.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Updated tasks list is required.'
      });
    }

    // Apply updates safely to tasks table
    let appliedCount = 0;
    for (const t of updatedTasks) {
      const taskId = Number(t.id || t.task_id);
      const newStart = t.startDate ? new Date(t.startDate) : null;
      const newDeadline = t.endDate ? new Date(t.endDate) : (t.deadline ? new Date(t.deadline) : null);
      const duration = Number(t.durationDays) || 1;

      if (taskId && newStart && newDeadline) {
        await db.execute(
          `UPDATE tasks SET start_date = ?, deadline = ?, duration_days = ? WHERE user_id = ? AND task_id = ?`,
          [newStart, newDeadline, duration, userId, taskId]
        );
        appliedCount++;
      }
    }

    return res.status(200).json({
      success: true,
      message: `Successfully applied schedule updates to ${appliedCount} task(s).`,
      appliedCount
    });
  } catch (error) {
    console.error('Apply Simulation Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to apply simulated schedule'
    });
  }
};

module.exports = {
  runSimulation,
  parseQuery,
  explainSimulation,
  compareScenarios,
  applySimulation
};

