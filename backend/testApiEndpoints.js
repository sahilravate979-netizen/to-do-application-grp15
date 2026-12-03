const { app, server } = require('./server');

async function runTests() {
  const baseUrl = 'http://127.0.0.1:3000';
  console.log('=== STARTING BACKEND API INTEGRATION TESTS ===\n');

  try {
    // 1. Test GET /api/tasks
    console.log('1. Testing GET /api/tasks...');
    let res = await fetch(`${baseUrl}/api/tasks`);
    let data = await res.json();
    console.log(` -> Status: ${res.status}, Tasks found: ${data.data?.length}`);
    if (!res.ok || !data.success) throw new Error('GET /api/tasks failed');

    // 2. Test GET /api/dependencies
    console.log('\n2. Testing GET /api/dependencies...');
    res = await fetch(`${baseUrl}/api/dependencies`);
    data = await res.json();
    console.log(` -> Status: ${res.status}, Dependencies found: ${data.data?.length}`);
    if (!res.ok) throw new Error('GET /api/dependencies failed');

    // 3. Test Cycle Detection Validation POST /api/dependencies/validate
    console.log('\n3. Testing Dependency Cycle Validation (5 -> 1)...');
    res = await fetch(`${baseUrl}/api/dependencies/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ predecessorId: 5, successorId: 1 })
    });
    data = await res.json();
    console.log(` -> Status: ${res.status}, Valid: ${data.valid}, Error: "${data.error}"`);
    if (data.valid !== false) throw new Error('Cycle detection failed to reject circular dependency!');

    // 4. Test What-If Simulation POST /api/simulator/simulate
    console.log('\n4. Testing What-If Simulation (Delay Database Design by 3 days)...');
    res = await fetch(`${baseUrl}/api/simulator/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scenario: {
          targetTaskId: 1,
          changeType: 'DELAY',
          value: 3,
          description: 'Delay Database Design by 3 days'
        }
      })
    });
    data = await res.json();
    console.log(` -> Status: ${res.status}`);
    console.log(` -> Baseline Completion: ${data.data?.baseline?.projectCompletionDate}`);
    console.log(` -> Simulated Completion: ${data.data?.simulated?.projectCompletionDate}`);
    console.log(` -> Project Delay: ${data.data?.impactAnalysis?.totalProjectDelayDays} days`);
    console.log(` -> Affected Tasks: ${data.data?.impactAnalysis?.affectedTasksCount}`);
    console.log(` -> Deadline Risks: ${data.data?.impactAnalysis?.deadlineViolationsCount}`);
    if (!res.ok || !data.data) throw new Error('Simulation API failed');

    const simulationResult = data.data;

    // 5. Test AI Explain POST /api/simulator/ai-explain
    console.log('\n5. Testing AI Impact Explanation...');
    res = await fetch(`${baseUrl}/api/simulator/ai-explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulationResult })
    });
    data = await res.json();
    console.log(` -> Status: ${res.status}`);
    console.log(` -> Model: ${data.data?.model}`);
    console.log(` -> Summary: "${data.data?.summary}"`);
    console.log(` -> Risk Level: ${data.data?.riskLevel}`);
    console.log(` -> Recommendations: ${data.data?.recommendations?.length}`);
    if (!res.ok || !data.data?.summary) throw new Error('AI Explain API failed');

    // 6. Test AI Natural Language Query Parser POST /api/simulator/ai-parse
    console.log('\n6. Testing Natural Language Query Parser ("What happens if I delay Database Design by 3 days?")...');
    res = await fetch(`${baseUrl}/api/simulator/ai-parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'What happens if I delay Database Design by 3 days?' })
    });
    data = await res.json();
    console.log(` -> Status: ${res.status}`);
    console.log(` -> Parsed Task ID: ${data.data?.targetTaskId} (${data.data?.targetTaskTitle})`);
    console.log(` -> Action: ${data.data?.changeType}, Value: ${data.data?.value}`);
    if (!res.ok || data.data?.targetTaskId !== 1) throw new Error('AI Parser failed');

    // 7. Test Multi-Scenario Comparison POST /api/simulator/compare
    console.log('\n7. Testing Multi-Scenario Comparison...');
    res = await fetch(`${baseUrl}/api/simulator/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scenarios: [
          { id: 'A', name: 'Delay DB by 3 days', targetTaskId: 1, changeType: 'DELAY', value: 3 },
          { id: 'B', name: 'Delay DB by 1 day', targetTaskId: 1, changeType: 'DELAY', value: 1 }
        ]
      })
    });
    data = await res.json();
    console.log(` -> Status: ${res.status}, Scenarios evaluated: ${data.data?.length}`);
    if (!res.ok || data.data?.length !== 2) throw new Error('Compare API failed');

    // 8. Test Apply Approved Simulation POST /api/simulator/apply
    console.log('\n8. Testing Apply Approved Schedule with Confirmation...');
    res = await fetch(`${baseUrl}/api/simulator/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        confirmation: true,
        updatedTasks: [
          { id: 1, startDate: '2026-11-28', endDate: '2026-11-30', durationDays: 2 }
        ]
      })
    });
    data = await res.json();
    console.log(` -> Status: ${res.status}, Applied count: ${data.appliedCount}`);
    if (!res.ok || data.appliedCount !== 1) throw new Error('Apply API failed');

    console.log('\n=== ALL API INTEGRATION TESTS PASSED 100%! ===');
  } catch (err) {
    console.error('\nFAILED TEST:', err.message);
  } finally {
    server.close();
    process.exit(0);
  }
}

setTimeout(runTests, 1000);
