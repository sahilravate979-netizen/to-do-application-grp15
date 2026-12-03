/**
 * Deterministic Project Scheduling Engine
 * Implements Critical Path Method (CPM), forward/backward topological scheduling,
 * and What-If perturbation analysis.
 */

const DAGService = require('./dagService');

class SchedulingEngine {
  /**
   * Helper to normalize a date to midnight UTC/local ISO string
   */
  static parseDate(d) {
    if (!d) return null;
    const date = new Date(d);
    return isNaN(date.getTime()) ? null : date;
  }

  static formatDate(d) {
    if (!d) return null;
    const date = new Date(d);
    if (isNaN(date.getTime())) return null;
    return date.toISOString().split('T')[0];
  }

  static addDays(d, days) {
    const res = new Date(d);
    res.setDate(res.getDate() + days);
    return res;
  }

  static diffDays(d1, d2) {
    if (!d1 || !d2) return 0;
    const msPerDay = 1000 * 60 * 60 * 24;
    const utc1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const utc2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
    return Math.round((utc1 - utc2) / msPerDay);
  }

  /**
   * Computes baseline schedule from task dates, durations and dependencies.
   */
  static computeBaseline(tasks = [], dependencies = []) {
    const dag = new DAGService(tasks, dependencies);
    const cycleCheck = dag.detectCycle();
    if (cycleCheck.hasCycle) {
      throw new Error(`Circular dependency detected: ${cycleCheck.cycle.map(c => c.title).join(' -> ')}`);
    }

    const sortedTasks = dag.topologicalSort();
    const scheduled = new Map();

    // Default reference date is today if tasks don't specify dates
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 1. Initial Pass: normalize dates and durations
    for (const t of sortedTasks) {
      const id = Number(t.id || t.task_id);
      let duration = Number(t.duration_days);
      if (!duration || duration <= 0) duration = 1;

      let start = this.parseDate(t.start_date);
      let deadline = this.parseDate(t.deadline || t.dueDate);

      if (!start && deadline) {
        // Derive start from deadline - duration
        start = this.addDays(deadline, -duration);
      } else if (!start) {
        start = new Date(today);
      }

      let end = this.addDays(start, duration);

      scheduled.set(id, {
        id,
        title: t.title,
        description: t.description || '',
        priority: t.priority || 'Medium',
        status: t.status || 'Pending',
        duration,
        deadline,
        start,
        end,
        earlyStart: start,
        earlyEnd: end,
        slack: 0,
        isCritical: false
      });
    }

    // 2. Forward Pass: satisfy dependency constraints
    for (const t of sortedTasks) {
      const id = Number(t.id || t.task_id);
      const current = scheduled.get(id);
      const predecessors = dag.revAdjList.get(id) || new Set();

      let constrainedStart = new Date(current.start);

      for (const predId of predecessors) {
        const pred = scheduled.get(predId);
        if (!pred) continue;

        const meta = dag.depMetadata.get(`${predId}->${id}`) || { type: 'FS', lag: 0 };
        const lag = Number(meta.lag || 0);

        if (meta.type === 'FS') {
          // Finish-to-Start: successor start >= predecessor end + lag
          const requiredStart = this.addDays(pred.end, lag);
          if (requiredStart > constrainedStart) {
            constrainedStart = requiredStart;
          }
        } else if (meta.type === 'SS') {
          // Start-to-Start: successor start >= predecessor start + lag
          const requiredStart = this.addDays(pred.start, lag);
          if (requiredStart > constrainedStart) {
            constrainedStart = requiredStart;
          }
        }
      }

      current.start = constrainedStart;
      current.end = this.addDays(constrainedStart, current.duration);
      current.earlyStart = current.start;
      current.earlyEnd = current.end;
    }

    // 3. Project Completion & Backward Pass (Slack & Critical Path calculation)
    let projectCompletion = new Date(today);
    for (const item of scheduled.values()) {
      if (item.end > projectCompletion) {
        projectCompletion = item.end;
      }
    }

    // Backward pass for late start / finish
    for (let i = sortedTasks.length - 1; i >= 0; i--) {
      const id = Number(sortedTasks[i].id || sortedTasks[i].task_id);
      const current = scheduled.get(id);
      const successors = dag.adjList.get(id) || new Set();

      let lateFinish = current.deadline && current.deadline < projectCompletion
        ? new Date(current.deadline)
        : new Date(projectCompletion);

      for (const succId of successors) {
        const succ = scheduled.get(succId);
        if (!succ) continue;
        const meta = dag.depMetadata.get(`${id}->${succId}`) || { type: 'FS', lag: 0 };
        const lag = Number(meta.lag || 0);

        if (meta.type === 'FS') {
          const succLimit = this.addDays(succ.earlyStart, -lag);
          if (succLimit < lateFinish) {
            lateFinish = succLimit;
          }
        }
      }

      const lateStart = this.addDays(lateFinish, -current.duration);
      const slack = Math.max(0, this.diffDays(lateStart, current.earlyStart));
      current.slack = slack;
      current.isCritical = slack === 0;
    }

    return {
      dag,
      scheduledTasks: Array.from(scheduled.values()),
      projectCompletionDate: projectCompletion
    };
  }

  /**
   * Run a What-If simulation without modifying the database.
   *
   * @param {Array<Object>} tasks - Base tasks
   * @param {Array<Object>} dependencies - Base dependencies
   * @param {Object} scenario - Simulation parameters
   *   targetTaskId: number
   *   changeType: 'DELAY' | 'MOVE_EARLIER' | 'DURATION_CHANGE' | 'STATUS_CHANGE' | 'PRIORITY_CHANGE'
   *   value: number of days or new status/priority
   */
  static simulate(tasks = [], dependencies = [], scenario = {}) {
    const { dag, scheduledTasks: baselineTasks, projectCompletionDate: baselineCompletion } =
      this.computeBaseline(tasks, dependencies);

    const baselineMap = new Map();
    baselineTasks.forEach(t => baselineMap.set(t.id, t));

    const targetTaskId = Number(scenario.targetTaskId);
    const changeType = (scenario.changeType || 'DELAY').toUpperCase();
    const value = scenario.value;

    if (!baselineMap.has(targetTaskId)) {
      throw new Error(`Target task ID ${targetTaskId} not found in project.`);
    }

    // Clone tasks for in-memory simulation (pure immutable evaluation)
    const simulatedMap = new Map();
    for (const [id, t] of baselineMap.entries()) {
      simulatedMap.set(id, {
        id: t.id,
        title: t.title,
        priority: t.priority,
        status: t.status,
        duration: t.duration,
        deadline: t.deadline ? new Date(t.deadline) : null,
        start: new Date(t.start),
        end: new Date(t.end),
        isTarget: id === targetTaskId,
        delayDays: 0,
        isAffected: false,
        deadlineViolation: false,
        daysOverdue: 0,
        flexibilityDays: t.slack
      });
    }

    // Apply primary change to target task
    const target = simulatedMap.get(targetTaskId);

    switch (changeType) {
      case 'DELAY': {
        const days = Number(value) || 0;
        target.start = this.addDays(target.start, days);
        target.end = this.addDays(target.end, days);
        break;
      }
      case 'MOVE_EARLIER': {
        const days = Math.abs(Number(value) || 0);
        target.start = this.addDays(target.start, -days);
        target.end = this.addDays(target.end, -days);
        break;
      }
      case 'DURATION_CHANGE': {
        const newDuration = Math.max(1, Number(value) || target.duration);
        target.duration = newDuration;
        target.end = this.addDays(target.start, newDuration);
        break;
      }
      case 'STATUS_CHANGE': {
        target.status = String(value);
        if (target.status.toLowerCase() === 'blocked') {
          // If blocked, assume at least 3-day hold unless otherwise specified
          const holdDays = Number(scenario.blockedDurationDays) || 3;
          target.start = this.addDays(target.start, holdDays);
          target.end = this.addDays(target.end, holdDays);
        }
        break;
      }
      case 'PRIORITY_CHANGE': {
        target.priority = String(value);
        break;
      }
      default:
        break;
    }

    // Topological forward propagation to calculate ripple effects on dependent tasks
    const sortedTasks = dag.topologicalSort();

    for (const t of sortedTasks) {
      const id = Number(t.id || t.task_id);
      const curr = simulatedMap.get(id);
      const predecessors = dag.revAdjList.get(id) || new Set();

      // Independent tasks keep their planned baseline dates unless pushed by a predecessor
      let minStart = new Date(curr.start);

      for (const predId of predecessors) {
        const pred = simulatedMap.get(predId);
        if (!pred) continue;

        const meta = dag.depMetadata.get(`${predId}->${id}`) || { type: 'FS', lag: 0 };
        const lag = Number(meta.lag || 0);

        if (meta.type === 'FS') {
          const reqStart = this.addDays(pred.end, lag);
          if (reqStart > minStart) {
            minStart = reqStart;
          }
        } else if (meta.type === 'SS') {
          const reqStart = this.addDays(pred.start, lag);
          if (reqStart > minStart) {
            minStart = reqStart;
          }
        }
      }

      if (minStart > curr.start) {
        curr.start = minStart;
        curr.end = this.addDays(minStart, curr.duration);
      }
    }

    // Calculate final metrics, deltas, deadline violations and slack
    let simulatedProjectCompletion = new Date(0);
    const affectedTasks = [];
    const deadlineRisks = [];

    for (const [id, sim] of simulatedMap.entries()) {
      const base = baselineMap.get(id);
      const delayDays = this.diffDays(sim.end, base.end);
      sim.delayDays = delayDays;
      sim.isAffected = delayDays !== 0 || (id === targetTaskId && changeType !== 'DELAY');

      if (sim.end > simulatedProjectCompletion) {
        simulatedProjectCompletion = sim.end;
      }

      if (sim.deadline) {
        const daysOver = this.diffDays(sim.end, sim.deadline);
        if (daysOver > 0) {
          sim.deadlineViolation = true;
          sim.daysOverdue = daysOver;
          deadlineRisks.push({
            taskId: sim.id,
            title: sim.title,
            deadline: this.formatDate(sim.deadline),
            projectedEnd: this.formatDate(sim.end),
            daysOverdue: daysOver,
            severity: daysOver > 3 ? 'CRITICAL' : 'WARNING'
          });
        }
      }

      // Remaining slack to deadline
      if (sim.deadline) {
        sim.flexibilityDays = Math.max(0, this.diffDays(sim.deadline, sim.end));
      } else {
        sim.flexibilityDays = Math.max(0, this.diffDays(simulatedProjectCompletion, sim.end));
      }

      if (sim.isAffected) {
        affectedTasks.push({
          taskId: sim.id,
          title: sim.title,
          isTarget: sim.isTarget,
          originalStart: this.formatDate(base.start),
          originalEnd: this.formatDate(base.end),
          simulatedStart: this.formatDate(sim.start),
          simulatedEnd: this.formatDate(sim.end),
          delayDays: sim.delayDays,
          deadlineViolation: sim.deadlineViolation,
          daysOverdue: sim.daysOverdue
        });
      }
    }

    const totalProjectDelay = Math.max(0, this.diffDays(simulatedProjectCompletion, baselineCompletion));

    // Downstream direct and indirect tasks affected
    const downstream = dag.getDownstreamTasks(targetTaskId).map(d => ({
      id: Number(d.id || d.task_id),
      title: d.title
    }));

    return {
      scenario: {
        targetTaskId,
        targetTaskTitle: target.title,
        changeType,
        value,
        description: scenario.description || `Simulated ${changeType} on "${target.title}"`
      },
      baseline: {
        projectCompletionDate: this.formatDate(baselineCompletion),
        tasks: baselineTasks.map(t => ({
          id: t.id,
          title: t.title,
          startDate: this.formatDate(t.start),
          endDate: this.formatDate(t.end),
          deadline: this.formatDate(t.deadline),
          durationDays: t.duration,
          isCritical: t.isCritical,
          slackDays: t.slack
        }))
      },
      simulated: {
        projectCompletionDate: this.formatDate(simulatedProjectCompletion),
        totalProjectDelayDays: totalProjectDelay,
        tasks: Array.from(simulatedMap.values()).map(t => ({
          id: t.id,
          title: t.title,
          startDate: this.formatDate(t.start),
          endDate: this.formatDate(t.end),
          deadline: this.formatDate(t.deadline),
          durationDays: t.duration,
          delayDays: t.delayDays,
          isAffected: t.isAffected,
          deadlineViolation: t.deadlineViolation,
          daysOverdue: t.daysOverdue,
          flexibilityDays: t.flexibilityDays
        }))
      },
      impactAnalysis: {
        dependentTasksCount: downstream.length,
        dependentTasks: downstream,
        affectedTasksCount: affectedTasks.length,
        affectedTasks: affectedTasks,
        deadlineViolationsCount: deadlineRisks.length,
        deadlineRisks: deadlineRisks,
        totalProjectDelayDays: totalProjectDelay,
        isProjectDelayed: totalProjectDelay > 0,
        criticalPathAffected: baselineTasks.filter(b => b.isCritical && simulatedMap.get(b.id)?.delayDays > 0).map(t => t.title)
      }
    };
  }

  /**
   * Run multiple scenarios for side-by-side comparison.
   */
  static compareScenarios(tasks = [], dependencies = [], scenarioList = []) {
    return scenarioList.map((sc, index) => {
      const result = this.simulate(tasks, dependencies, sc);
      return {
        scenarioId: sc.id || `Scenario-${String.fromCharCode(65 + index)}`,
        scenarioName: sc.name || result.scenario.description,
        targetTaskId: result.scenario.targetTaskId,
        targetTaskTitle: result.scenario.targetTaskTitle,
        changeType: result.scenario.changeType,
        value: result.scenario.value,
        projectCompletionDate: result.simulated.projectCompletionDate,
        totalProjectDelayDays: result.impactAnalysis.totalProjectDelayDays,
        affectedTasksCount: result.impactAnalysis.affectedTasksCount,
        deadlineViolationsCount: result.impactAnalysis.deadlineViolationsCount,
        deadlineRisks: result.impactAnalysis.deadlineRisks
      };
    });
  }
}

module.exports = SchedulingEngine;

