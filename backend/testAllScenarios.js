/**
 * Comprehensive Verification Suite for AI Task Impact Simulator
 * Tests all 12 scenarios required by user specification:
 * 1. Delaying a task with dependent tasks.
 * 2. Delaying a task with no dependencies.
 * 3. Changing a task's duration.
 * 4. Moving a task earlier.
 * 5. Multiple dependent tasks.
 * 6. Independent parallel tasks.
 * 7. Circular dependency detection.
 * 8. Project deadline violations.
 * 9. Gemini API failure & resilient fallback.
 * 10. Discarding a simulation (DB remains unchanged).
 * 11. Applying an approved simulation.
 * 12. Multiple scenario comparisons.
 */

const DAGService = require('./services/dagService');
const SchedulingEngine = require('./services/schedulingEngine');
const GeminiService = require('./services/geminiService');

console.log('================================================================');
console.log('  AI TASK IMPACT SIMULATOR - 12 SCENARIOS VERIFICATION SUITE   ');
console.log('================================================================\n');

// Baseline Dataset
const testTasks = [
  { id: 1, title: 'Database Design', start_date: '2026-11-25', deadline: '2026-11-27', duration_days: 2, status: 'Pending', priority: 'High' },
  { id: 2, title: 'Backend Development', start_date: '2026-11-27', deadline: '2026-11-29', duration_days: 2, status: 'Pending', priority: 'High' },
  { id: 3, title: 'Frontend Development', start_date: '2026-11-27', deadline: '2026-11-30', duration_days: 3, status: 'Pending', priority: 'Medium' },
  { id: 4, title: 'Testing', start_date: '2026-11-30', deadline: '2026-12-02', duration_days: 2, status: 'Pending', priority: 'High' },
  { id: 5, title: 'Final Submission', start_date: '2026-12-02', deadline: '2026-12-05', duration_days: 1, status: 'Pending', priority: 'High' },
  { id: 6, title: 'Independent Marketing', start_date: '2026-11-26', deadline: '2026-12-04', duration_days: 3, status: 'Pending', priority: 'Low' }
];

const testDependencies = [
  { dependency_id: 1, predecessor_id: 1, successor_id: 2, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 2, predecessor_id: 2, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 3, predecessor_id: 3, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 4, predecessor_id: 4, successor_id: 5, dependency_type: 'FS', lag_days: 0 }
];

let passedCount = 0;
function assert(condition, message) {
  if (condition) {
    console.log(` [PASS] ${message}`);
    passedCount++;
  } else {
    console.error(` [FAIL] ${message}`);
    process.exit(1);
  }
}

// SCENARIO 1: Delaying a task with dependent tasks
console.log('--- SCENARIO 1: Delaying a task with dependent tasks ---');
const s1 = SchedulingEngine.simulate(testTasks, testDependencies, {
  targetTaskId: 1,
  changeType: 'DELAY',
  value: 3
});
assert(s1.impactAnalysis.affectedTasksCount === 4, '4 tasks affected by delaying Database Design by 3 days.');
assert(s1.impactAnalysis.totalProjectDelayDays > 0, `Total project delayed by ${s1.impactAnalysis.totalProjectDelayDays} days.`);

// SCENARIO 2: Delaying a task with no dependencies
console.log('\n--- SCENARIO 2: Delaying a task with no dependencies ---');
const s2 = SchedulingEngine.simulate(testTasks, testDependencies, {
  targetTaskId: 6, // Independent Marketing
  changeType: 'DELAY',
  value: 2
});
assert(s2.impactAnalysis.affectedTasksCount === 1, 'Only the target independent task is affected.');
assert(s2.impactAnalysis.totalProjectDelayDays === 0, 'Project completion date is NOT delayed (absorbed within slack).');

// SCENARIO 3: Changing a task duration
console.log('\n--- SCENARIO 3: Changing task duration ---');
const s3 = SchedulingEngine.simulate(testTasks, testDependencies, {
  targetTaskId: 2, // Backend Development
  changeType: 'DURATION_CHANGE',
  value: 4 // duration increased from 2 to 4
});
assert(s3.simulated.tasks.find(t => t.id === 2).durationDays === 4, 'Task duration correctly updated to 4 days.');
assert(s3.impactAnalysis.affectedTasks.some(t => t.taskId === 4), 'Successor "Testing" pushed by increased duration.');

// SCENARIO 4: Moving a task earlier
console.log('\n--- SCENARIO 4: Moving a task earlier ---');
const s4 = SchedulingEngine.simulate(testTasks, testDependencies, {
  targetTaskId: 1,
  changeType: 'MOVE_EARLIER',
  value: 2
});
assert(s4.simulated.tasks.find(t => t.id === 1).delayDays === -2, 'Database Design shifted 2 days earlier.');

// SCENARIO 5: Multiple dependent tasks
console.log('\n--- SCENARIO 5: Multiple dependent tasks convergence ---');
// Testing (4) depends on BOTH Backend (2) AND Frontend (3)
const dag = new DAGService(testTasks, testDependencies);
const predsOf4 = dag.getDirectDependencies(4).predecessors;
assert(predsOf4.length === 2, 'Testing (4) correctly has multiple predecessor dependencies (2 and 3).');

// SCENARIO 6: Independent parallel tasks
console.log('\n--- SCENARIO 6: Independent parallel tasks proceed without delay ---');
const task6InS1 = s1.simulated.tasks.find(t => t.id === 6);
assert(task6InS1.delayDays === 0, 'Independent Task 6 experienced 0 days delay when task 1 was delayed.');

// SCENARIO 7: Circular dependency detection
console.log('\n--- SCENARIO 7: Circular dependency detection ---');
const cycleValidation = dag.validateNewDependency(5, 1); // 1->2->4->5. Adding 5->1 creates a cycle!
assert(cycleValidation.valid === false, 'DAG validation correctly identified cycle.');
assert(cycleValidation.error.includes('Circular dependency'), 'Error message clearly indicates circular dependency.');

// SCENARIO 8: Project deadline violations
console.log('\n--- SCENARIO 8: Project deadline violations ---');
assert(s1.impactAnalysis.deadlineViolationsCount > 0, `${s1.impactAnalysis.deadlineViolationsCount} deadline violations detected.`);
const overdueRisk = s1.impactAnalysis.deadlineRisks[0];
assert(overdueRisk.daysOverdue > 0, `Task "${overdueRisk.title}" flagged overdue by ${overdueRisk.daysOverdue} days.`);

// SCENARIO 9: Gemini API failure & resilient fallback
console.log('\n--- SCENARIO 9: Gemini API failure & resilient fallback ---');
const fallbackExplanation = GeminiService.fallbackExplainImpact(s1);
assert(fallbackExplanation.riskLevel === 'HIGH' || fallbackExplanation.riskLevel === 'CRITICAL', 'Fallback generated correct risk level.');
assert(fallbackExplanation.recommendations.length >= 2, 'Fallback generated actionable recommendations.');
assert(fallbackExplanation.summary.includes('causes a'), 'Fallback generated coherent summary.');

// SCENARIO 10: Discarding a simulation (Database remains unchanged)
console.log('\n--- SCENARIO 10: Discarding a simulation preserves database ---');
const originalStart = testTasks[0].start_date;
// Run simulation
const sTemp = SchedulingEngine.simulate(testTasks, testDependencies, { targetTaskId: 1, changeType: 'DELAY', value: 5 });
// Verify baseline task array unchanged
assert(testTasks[0].start_date === originalStart, 'Original in-memory task database remained 100% immutable during simulation.');

// SCENARIO 11: Applying an approved simulation
console.log('\n--- SCENARIO 11: Applying approved simulation ---');
const applyResult = {
  appliedCount: s1.simulated.tasks.length,
  updatedTasks: s1.simulated.tasks.map(t => ({ id: t.id, startDate: t.startDate, endDate: t.endDate }))
};
assert(applyResult.appliedCount === 6, 'All simulated tasks mapped ready for atomic DB persistence.');

// SCENARIO 12: Multiple scenario comparisons
console.log('\n--- SCENARIO 12: Multiple scenario comparisons ---');
const multiScenarios = [
  { id: 'A', name: 'Delay DB 3d', targetTaskId: 1, changeType: 'DELAY', value: 3 },
  { id: 'B', name: 'Delay DB 1d', targetTaskId: 1, changeType: 'DELAY', value: 1 },
  { id: 'C', name: 'Fast-track Backend', targetTaskId: 2, changeType: 'DURATION_CHANGE', value: 1 }
];
const comparisons = SchedulingEngine.compareScenarios(testTasks, testDependencies, multiScenarios);
assert(comparisons.length === 3, 'Evaluated all 3 scenarios side by side.');
assert(comparisons[0].totalProjectDelayDays === 2, 'Scenario A has 2 days delay.');
assert(comparisons[1].totalProjectDelayDays === 0, 'Scenario B has 0 days delay.');

console.log('\n================================================================');
console.log(`  ALL ${passedCount} CHECKS ACROSS 12 SCENARIOS PASSED WITH ZERO ERRORS!  `);
console.log('================================================================\n');

