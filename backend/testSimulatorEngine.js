/**
 * Unit Test for DAG Service and Scheduling Engine
 */

const DAGService = require('./services/dagService');
const SchedulingEngine = require('./services/schedulingEngine');

console.log('=== RUNNING SIMULATOR ENGINE TESTS ===\n');

// 1. Create tasks from user prompt example
const sampleTasks = [
  { id: 1, title: 'Database Design', start_date: '2026-11-25', deadline: '2026-11-27', duration_days: 2, status: 'Pending', priority: 'High' },
  { id: 2, title: 'Backend Development', start_date: '2026-11-27', deadline: '2026-11-29', duration_days: 2, status: 'Pending', priority: 'High' },
  { id: 3, title: 'Frontend Development', start_date: '2026-11-27', deadline: '2026-11-30', duration_days: 3, status: 'Pending', priority: 'Medium' },
  { id: 4, title: 'Testing', start_date: '2026-11-29', deadline: '2026-12-02', duration_days: 3, status: 'Pending', priority: 'High' },
  { id: 5, title: 'Final Submission', start_date: '2026-12-02', deadline: '2026-12-05', duration_days: 1, status: 'Pending', priority: 'High' },
  { id: 6, title: 'Documentation & Marketing', start_date: '2026-11-26', deadline: '2026-12-04', duration_days: 2, status: 'Pending', priority: 'Low' } // Independent task
];

// Dependencies:
// Database Design (1) -> Backend Development (2)
// Backend Development (2) -> Testing (4)
// Frontend Development (3) -> Testing (4)
// Testing (4) -> Final Submission (5)
// Documentation & Marketing (6) is independent!
const sampleDependencies = [
  { dependency_id: 1, predecessor_id: 1, successor_id: 2, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 2, predecessor_id: 2, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 3, predecessor_id: 3, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 4, predecessor_id: 4, successor_id: 5, dependency_type: 'FS', lag_days: 0 }
];

// TEST A: Cycle Detection
console.log('--- TEST 1: Cycle Detection ---');
const dag = new DAGService(sampleTasks, sampleDependencies);
const cycleCheck = dag.detectCycle();
console.log('Original graph has cycle:', cycleCheck.hasCycle);

// Try adding a cycle: 5 -> 1
const invalidCheck = dag.validateNewDependency(5, 1);
console.log('Adding 5 -> 1 permitted?:', invalidCheck.valid, '| Error:', invalidCheck.error);

// TEST B: Topological Sort
console.log('\n--- TEST 2: Topological Sorting ---');
const sorted = dag.topologicalSort();
console.log('Execution Order:', sorted.map(t => t.title).join(' -> '));

// TEST C: Downstream Tasks of Database Design (1)
console.log('\n--- TEST 3: Downstream Tasks of Database Design ---');
const downstream = dag.getDownstreamTasks(1);
console.log('Dependent on DB Design:', downstream.map(t => t.title).join(', '));

// TEST D: Baseline Schedule Calculation
console.log('\n--- TEST 4: Baseline Schedule ---');
const baselineResult = SchedulingEngine.computeBaseline(sampleTasks, sampleDependencies);
console.log('Baseline Project Completion:', SchedulingEngine.formatDate(baselineResult.projectCompletionDate));
baselineResult.scheduledTasks.forEach(t => {
  console.log(` - ${t.title}: Start=${SchedulingEngine.formatDate(t.start)}, End=${SchedulingEngine.formatDate(t.end)}, Slack=${t.slack}d, Critical=${t.isCritical}`);
});

// TEST E: What-If Simulation - Delay Database Design by 3 days
console.log('\n--- TEST 5: Simulation - Delay Database Design by 3 Days ---');
const simResult = SchedulingEngine.simulate(sampleTasks, sampleDependencies, {
  targetTaskId: 1,
  changeType: 'DELAY',
  value: 3,
  description: 'Delay Database Design by 3 days'
});

console.log('Simulated Completion Date:', simResult.simulated.projectCompletionDate);
console.log('Total Project Delay:', simResult.impactAnalysis.totalProjectDelayDays, 'days');
console.log('Affected Tasks Count:', simResult.impactAnalysis.affectedTasksCount);
console.log('Affected Tasks:');
simResult.impactAnalysis.affectedTasks.forEach(t => {
  console.log(`  * ${t.title} (Target: ${t.isTarget}): Original [${t.originalStart} to ${t.originalEnd}] -> New [${t.simulatedStart} to ${t.simulatedEnd}], Shift: +${t.delayDays}d, Breach: ${t.deadlineViolation}`);
});

console.log('Deadline Violations Count:', simResult.impactAnalysis.deadlineViolationsCount);
simResult.impactAnalysis.deadlineRisks.forEach(r => {
  console.log(`  ! WARNING: Task "${r.title}" projected to finish ${r.projectedEnd}, exceeding deadline ${r.deadline} by ${r.daysOverdue} days!`);
});

// Verify independent task 6 did NOT move
const task6Sim = simResult.simulated.tasks.find(t => t.id === 6);
console.log(`Independent Task "${task6Sim.title}" Delay: ${task6Sim.delayDays} days (Should be 0)`);

// TEST F: Scenario Comparison (A vs B vs C)
console.log('\n--- TEST 6: Multi-Scenario Comparison ---');
const scenarios = [
  { id: 'Scenario-A', name: 'Delay DB Design by 3 days', targetTaskId: 1, changeType: 'DELAY', value: 3 },
  { id: 'Scenario-B', name: 'Delay DB Design by 1 day', targetTaskId: 1, changeType: 'DELAY', value: 1 },
  { id: 'Scenario-C', name: 'Accelerate Backend (duration: 1 day)', targetTaskId: 2, changeType: 'DURATION_CHANGE', value: 1 }
];
const comparison = SchedulingEngine.compareScenarios(sampleTasks, sampleDependencies, scenarios);
comparison.forEach(c => {
  console.log(`[${c.scenarioId}] ${c.scenarioName} => Completion: ${c.projectCompletionDate}, Delay: ${c.totalProjectDelayDays}d, Affected: ${c.affectedTasksCount}, Deadline Breaches: ${c.deadlineViolationsCount}`);
});

console.log('\n=== ALL ENGINE TESTS COMPLETED SUCCESSFULLY ===');

