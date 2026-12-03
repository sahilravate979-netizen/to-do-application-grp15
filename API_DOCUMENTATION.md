# To-Do Application - Backend API Documentation

## Base URL

Authentication: `http://localhost:3000/api/auth`

Admin: `http://localhost:3000/api/admin`

## 1. User Registration

- **Method:** POST
- **Endpoint:** `/api/auth/register`

**Request Body:**
```json
{
  "name": "Test User",
  "email": "test@gmail.com",
  "password": "password123"
}
```

## 2. User Login

- **Method:** POST
- **Endpoint:** `/api/auth/login`

**Request Body:**
```json
{
  "email": "test@gmail.com",
  "password": "password123"
}
```

Returns an authentication token and user role (`User` or `Admin`).

## 3. User Profile

- **Method:** GET
- **Endpoint:** `/api/auth/profile`
- **Authentication:** Bearer Token Required

## 4. Protected Test API

- **Method:** GET
- **Endpoint:** `/api/auth/test-protected`
- **Authentication:** Bearer Token Required

# Admin APIs

All Admin APIs require an Admin Bearer Token.

## 5. Admin Login

- **Method:** POST
- **Endpoint:** `/api/auth/login`

**Request Body:**
```json
{
  "email": "admin@example.com",
  "password": "Admin12345"
}
```

## 6. View All Registered Users

- **Method:** GET
- **Endpoint:** `/api/admin/users`
- **Authentication:** Admin Bearer Token Required

Returns all registered users with their user ID, name, email, role and registration date.

## 7. View Tasks of a Particular User

- **Method:** GET
- **Endpoint:** `/api/admin/users/:userId/tasks`
- **Authentication:** Admin Bearer Token Required

**Example:**
`http://localhost:3000/api/admin/users/4/tasks`

Returns the selected user's details and their tasks, including task status, priority and deadline.

## 8. View Overall Task Progress

- **Method:** GET
- **Endpoint:** `/api/admin/progress`
- **Authentication:** Admin Bearer Token Required

Returns task statistics for each normal user:

- Total Tasks
- Pending Tasks
- In Progress Tasks
- Completed Tasks

## Access Control

- **User:** Can access normal user functionalities.
- **Admin:** Can access Admin functionalities.
- Normal Users cannot access Admin APIs.
- Unauthorized requests receive `401 Unauthorized` or `403 Forbidden`, depending on the authentication failure.

---

# AI Task Impact Simulator & Dependency APIs

Base URL: `http://localhost:3000/api`

## 9. Get Project Dependencies
- **Method:** `GET`
- **Endpoint:** `/api/dependencies`
- **Description:** Returns all DAG dependencies between project tasks.

## 10. Validate Dependency & Detect Cycles
- **Method:** `POST`
- **Endpoint:** `/api/dependencies/validate`
- **Request Body:**
```json
{
  "predecessorId": 5,
  "successorId": 1
}
```
- **Response:**
```json
{
  "success": true,
  "valid": false,
  "error": "Circular dependency detected: Making \"Database Design\" depend on \"Final Submission\" creates a closed dependency cycle.",
  "cycleRisk": true
}
```

## 11. Create Dependency
- **Method:** `POST`
- **Endpoint:** `/api/dependencies`
- **Request Body:**
```json
{
  "predecessorId": 1,
  "successorId": 2,
  "dependencyType": "FS",
  "lagDays": 0
}
```

## 12. Delete Dependency
- **Method:** `DELETE`
- **Endpoint:** `/api/dependencies/:id`

## 13. Run What-If Schedule Simulation
- **Method:** `POST`
- **Endpoint:** `/api/simulator/simulate`
- **Description:** Deterministic CPM simulation engine. Does NOT alter database records.
- **Request Body:**
```json
{
  "scenario": {
    "targetTaskId": 1,
    "changeType": "DELAY",
    "value": 3,
    "description": "Delay Database Design by 3 days"
  }
}
```
- **Response:**
```json
{
  "success": true,
  "data": {
    "baseline": {
      "projectCompletionDate": "2026-12-05",
      "tasks": [...]
    },
    "simulated": {
      "projectCompletionDate": "2026-12-07",
      "totalProjectDelayDays": 2,
      "tasks": [...]
    },
    "impactAnalysis": {
      "totalProjectDelayDays": 2,
      "affectedTasksCount": 4,
      "deadlineViolationsCount": 3,
      "deadlineRisks": [...],
      "affectedTasks": [...]
    }
  }
}
```

## 14. Natural Language Query Parser (Gemini AI)
- **Method:** `POST`
- **Endpoint:** `/api/simulator/ai-parse`
- **Request Body:**
```json
{
  "query": "What happens if I delay Database Design by 3 days?"
}
```
- **Response:**
```json
{
  "success": true,
  "data": {
    "targetTaskId": 1,
    "targetTaskTitle": "Database Design",
    "changeType": "DELAY",
    "value": 3
  }
}
```

## 15. AI Impact Explanation (Gemini API)
- **Method:** `POST`
- **Endpoint:** `/api/simulator/ai-explain`
- **Request Body:** `{ "simulationResult": { ... } }`
- **Response:** Structured JSON with executive summary, consequences, root cause analysis, and actionable mitigation recommendations.

## 16. Multi-Scenario Comparison
- **Method:** `POST`
- **Endpoint:** `/api/simulator/compare`
- **Request Body:** Array of scenarios (Scenario A, B, C)
- **Response:** Side-by-side completion metrics and delay delta analysis.

## 17. Apply Approved Schedule (Atomic Update)
- **Method:** `POST`
- **Endpoint:** `/api/simulator/apply`
- **Request Body:**
```json
{
  "confirmation": true,
  "updatedTasks": [
    { "id": 1, "startDate": "2026-11-28", "endDate": "2026-11-30", "durationDays": 2 }
  ]
}
```

---

# AI Model Benchmarking APIs (Gemini vs. Grok)

Base URL: `http://localhost:3000/api`

## 18. Check AI API Keys Status
- **Method:** `GET`
- **Endpoint:** `/api/benchmark/status`
- **Description:** Returns whether `GEMINI_API_KEY` and `GROK_API_KEY` are configured in `.env`.
- **Response:**
```json
{
  "gemini": { "model": "gemini-1.5-flash", "hasKey": true },
  "grok": { "model": "grok-beta", "hasKey": false }
}
```

## 19. Run Full Benchmark Comparison (10 Scenarios)
- **Method:** `POST`
- **Endpoint:** `/api/benchmark/run`
- **Description:** Runs 10 identical scheduling impact scenarios against Gemini API and Grok API, evaluating latency, accuracy, and clarity (1-5 scale).
- **Response:** Detailed metrics, per-scenario logs, and comparison summary.

