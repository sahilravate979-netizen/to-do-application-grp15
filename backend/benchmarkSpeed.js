const { performance } = require('perf_hooks');
const DAGService = require('./services/dagService');
const SchedulingEngine = require('./services/schedulingEngine');
const GeminiService = require('./services/geminiService');

const sampleTasks = [
  { id: 1, title: 'Database Design', start_date: '2026-11-25', deadline: '2026-11-27', duration_days: 2, status: 'Pending', priority: 'High' },
  { id: 2, title: 'Backend Development', start_date: '2026-11-27', deadline: '2026-11-29', duration_days: 2, status: 'Pending', priority: 'High' },
  { id: 3, title: 'Frontend Development', start_date: '2026-11-27', deadline: '2026-11-30', duration_days: 3, status: 'Pending', priority: 'Medium' },
  { id: 4, title: 'Testing', start_date: '2026-11-30', deadline: '2026-12-02', duration_days: 3, status: 'Pending', priority: 'High' },
  { id: 5, title: 'Final Submission', start_date: '2026-12-03', deadline: '2026-12-05', duration_days: 2, status: 'Pending', priority: 'High' },
  { id: 6, title: 'Documentation', start_date: '2026-11-26', deadline: '2026-12-04', duration_days: 3, status: 'Pending', priority: 'Low' }
];

const sampleDependencies = [
  { dependency_id: 1, predecessor_id: 1, successor_id: 2, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 2, predecessor_id: 2, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 3, predecessor_id: 3, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 4, predecessor_id: 4, successor_id: 5, dependency_type: 'FS', lag_days: 0 }
];

async function benchmark() {
  console.log('=== MEASURING REAL EXECUTION RESPONSE SPEEDS ===\n');

  // 1. DAG Cycle Detection Speed
  const t0 = performance.now();
  const dag = new DAGService(sampleTasks, sampleDependencies);
  const cycle = dag.validateNewDependency(5, 1);
  const t1 = performance.now();
  console.log(`1. DAG Cycle Detection: ${(t1 - t0).toFixed(3)} ms`);

  // 2. Deterministic Scheduling & What-If Simulation Speed
  const t2 = performance.now();
  const sim = SchedulingEngine.simulate(sampleTasks, sampleDependencies, {
    targetTaskId: 1,
    changeType: 'DELAY',
    value: 3
  });
  const t3 = performance.now();
  console.log(`2. Deterministic CPM Scheduling Engine: ${(t3 - t2).toFixed(3)} ms`);

  // 3. Multi-Scenario Comparison Speed (3 Scenarios)
  const t4 = performance.now();
  const scenarios = [
    { id: 'A', name: 'Delay 3d', targetTaskId: 1, changeType: 'DELAY', value: 3 },
    { id: 'B', name: 'Delay 1d', targetTaskId: 1, changeType: 'DELAY', value: 1 },
    { id: 'C', name: 'Compress 1d', targetTaskId: 2, changeType: 'DURATION_CHANGE', value: 1 }
  ];
  SchedulingEngine.compareScenarios(sampleTasks, sampleDependencies, scenarios);
  const t5 = performance.now();
  console.log(`3. Multi-Scenario Comparison (3 Scenarios): ${(t5 - t4).toFixed(3)} ms`);

  // 4. Natural Language Query Parsing Speed
  const t6 = performance.now();
  await GeminiService.parseQuery('What happens if I delay Database Design by 3 days?', sampleTasks);
  const t7 = performance.now();
  console.log(`4. Natural Language Query Parser: ${(t7 - t6).toFixed(3)} ms`);

  // 5. Impact Explanation Speed
  const t8 = performance.now();
  await GeminiService.explainImpact(sim);
  const t9 = performance.now();
  console.log(`5. Impact Explanation Generator: ${(t9 - t8).toFixed(3)} ms`);
}

benchmark();
