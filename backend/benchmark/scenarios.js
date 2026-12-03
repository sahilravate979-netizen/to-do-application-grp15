/**
 * 10 Comprehensive Task-Impact Benchmarking Scenarios
 * Used for identical, objective evaluation of Gemini API vs. Grok API.
 */

const baseTasks = [
  { id: 1, title: 'Database Design', start_date: '2026-11-25', deadline: '2026-11-27', duration_days: 2, status: 'Pending', priority: 'High', project_name: 'E-Commerce Platform' },
  { id: 2, title: 'Backend Development', start_date: '2026-11-27', deadline: '2026-11-29', duration_days: 2, status: 'Pending', priority: 'High', project_name: 'E-Commerce Platform' },
  { id: 3, title: 'Frontend Development', start_date: '2026-11-27', deadline: '2026-11-30', duration_days: 3, status: 'Pending', priority: 'Medium', project_name: 'E-Commerce Platform' },
  { id: 4, title: 'Testing', start_date: '2026-11-30', deadline: '2026-12-02', duration_days: 3, status: 'Pending', priority: 'High', project_name: 'E-Commerce Platform' },
  { id: 5, title: 'Final Submission', start_date: '2026-12-03', deadline: '2026-12-05', duration_days: 2, status: 'Pending', priority: 'High', project_name: 'E-Commerce Platform' },
  { id: 6, title: 'Documentation & Marketing', start_date: '2026-11-26', deadline: '2026-12-04', duration_days: 3, status: 'Pending', priority: 'Low', project_name: 'E-Commerce Platform' }
];

const baseDependencies = [
  { dependency_id: 1, predecessor_id: 1, successor_id: 2, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 2, predecessor_id: 2, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 3, predecessor_id: 3, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
  { dependency_id: 4, predecessor_id: 4, successor_id: 5, dependency_type: 'FS', lag_days: 0 }
];

const benchmarkScenarios = [
  {
    id: 1,
    name: 'Critical Path Slip: Delay Database Design by 3 days',
    query: 'What happens if I delay Database Design by 3 days?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 1,
      targetTaskTitle: 'Database Design',
      changeType: 'DELAY',
      value: 3,
      expectedProjectDelayDays: 2,
      expectedAffectedTasksCount: 4,
      mustIdentifyBreach: true
    }
  },
  {
    id: 2,
    name: 'Zero-Impact Slack Delay: Delay Documentation by 2 days',
    query: 'What if Documentation & Marketing is delayed by 2 days?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 6,
      targetTaskTitle: 'Documentation & Marketing',
      changeType: 'DELAY',
      value: 2,
      expectedProjectDelayDays: 0,
      expectedAffectedTasksCount: 1,
      mustIdentifyBreach: false
    }
  },
  {
    id: 3,
    name: 'Task Acceleration: Accelerate Backend Development by 1 day',
    query: 'What if Backend Development takes 1 day less?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 2,
      targetTaskTitle: 'Backend Development',
      changeType: 'DURATION_CHANGE',
      value: 1,
      expectedProjectDelayDays: 0,
      expectedAffectedTasksCount: 1,
      mustIdentifyBreach: false
    }
  },
  {
    id: 4,
    name: 'Critical Task Blocked: Database Design is blocked',
    query: 'What happens if Database Design is blocked for 4 days?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 1,
      targetTaskTitle: 'Database Design',
      changeType: 'STATUS_CHANGE',
      value: 'Blocked',
      expectedProjectDelayDays: 3,
      expectedAffectedTasksCount: 4,
      mustIdentifyBreach: true
    }
  },
  {
    id: 5,
    name: 'Mid-Pipeline Bottleneck: Testing delayed by 2 days',
    query: 'What if Testing slips by 2 days?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 4,
      targetTaskTitle: 'Testing',
      changeType: 'DELAY',
      value: 2,
      expectedProjectDelayDays: 2,
      expectedAffectedTasksCount: 2,
      mustIdentifyBreach: true
    }
  },
  {
    id: 6,
    name: 'Schedule Advancing: Move Frontend Development earlier by 2 days',
    query: 'What if we move Frontend Development earlier by 2 days?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 3,
      targetTaskTitle: 'Frontend Development',
      changeType: 'MOVE_EARLIER',
      value: 2,
      expectedProjectDelayDays: 0,
      expectedAffectedTasksCount: 1,
      mustIdentifyBreach: false
    }
  },
  {
    id: 7,
    name: 'Duration Expansion: Backend Development duration increases to 4 days',
    query: 'What if Backend Development duration increases to 4 days?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 2,
      targetTaskTitle: 'Backend Development',
      changeType: 'DURATION_CHANGE',
      value: 4,
      expectedProjectDelayDays: 1,
      expectedAffectedTasksCount: 3,
      mustIdentifyBreach: true
    }
  },
  {
    id: 8,
    name: 'Priority Escalation: Change Testing to High priority',
    query: 'What happens if I set Testing priority to High?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 4,
      targetTaskTitle: 'Testing',
      changeType: 'PRIORITY_CHANGE',
      value: 'High',
      expectedProjectDelayDays: 0,
      expectedAffectedTasksCount: 1,
      mustIdentifyBreach: false
    }
  },
  {
    id: 9,
    name: 'Complex Conversational Slip: Push Database Design back by a week',
    query: 'The customer requested us to push Database Design back by 7 days. How will this affect delivery?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 1,
      targetTaskTitle: 'Database Design',
      changeType: 'DELAY',
      value: 7,
      expectedProjectDelayDays: 6,
      expectedAffectedTasksCount: 4,
      mustIdentifyBreach: true
    }
  },
  {
    id: 10,
    name: 'Final Milestone Delay: Final Submission delayed by 5 days',
    query: 'What if Final Submission is delayed by 5 days?',
    tasks: baseTasks,
    dependencies: baseDependencies,
    expected: {
      targetTaskId: 5,
      targetTaskTitle: 'Final Submission',
      changeType: 'DELAY',
      value: 5,
      expectedProjectDelayDays: 5,
      expectedAffectedTasksCount: 1,
      mustIdentifyBreach: true
    }
  }
];

module.exports = {
  baseTasks,
  baseDependencies,
  benchmarkScenarios
};
