import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface TaskItem {
  id: number;
  task_id?: number;
  user_id?: number;
  title: string;
  description?: string;
  status: string;
  priority: string;
  start_date?: string;
  deadline?: string;
  dueDate?: string;
  duration_days?: number;
  project_name?: string;
}

export interface DependencyItem {
  dependency_id: number;
  predecessor_id: number;
  successor_id: number;
  dependency_type: string;
  lag_days: number;
  predecessor_title?: string;
  successor_title?: string;
}

export interface SimulationResult {
  scenario: {
    targetTaskId: number;
    targetTaskTitle: string;
    changeType: string;
    value: any;
    description: string;
  };
  baseline: {
    projectCompletionDate: string;
    tasks: Array<{
      id: number;
      title: string;
      startDate: string;
      endDate: string;
      deadline: string;
      durationDays: number;
      isCritical: boolean;
      slackDays: number;
    }>;
  };
  simulated: {
    projectCompletionDate: string;
    totalProjectDelayDays: number;
    tasks: Array<{
      id: number;
      title: string;
      startDate: string;
      endDate: string;
      deadline: string;
      durationDays: number;
      delayDays: number;
      isAffected: boolean;
      deadlineViolation: boolean;
      daysOverdue: number;
      flexibilityDays: number;
    }>;
  };
  impactAnalysis: {
    dependentTasksCount: number;
    dependentTasks: Array<{ id: number; title: string }>;
    affectedTasksCount: number;
    affectedTasks: Array<{
      taskId: number;
      title: string;
      isTarget: boolean;
      originalStart: string;
      originalEnd: string;
      simulatedStart: string;
      simulatedEnd: string;
      delayDays: number;
      deadlineViolation: boolean;
      daysOverdue: number;
    }>;
    deadlineViolationsCount: number;
    deadlineRisks: Array<{
      taskId: number;
      title: string;
      deadline: string;
      projectedEnd: string;
      daysOverdue: number;
      severity: string;
    }>;
    totalProjectDelayDays: number;
    isProjectDelayed: boolean;
    criticalPathAffected: string[];
  };
}

export interface AIExplanation {
  aiGenerated: boolean;
  model: string;
  summary: string;
  riskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  consequences: string[];
  rootCauseAnalysis: string;
  recommendations: Array<{
    title: string;
    description: string;
    feasibility: 'High' | 'Medium' | 'Low';
  }>;
}

@Injectable({
  providedIn: 'root'
})
export class SimulatorService {
  private baseUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  getTasks(): Observable<{ success: boolean; data: TaskItem[] }> {
    return this.http.get<{ success: boolean; data: TaskItem[] }>(
      `${this.baseUrl}/tasks`,
      { headers: this.getHeaders() }
    );
  }

  getDependencies(): Observable<{ success: boolean; data: DependencyItem[] }> {
    return this.http.get<{ success: boolean; data: DependencyItem[] }>(
      `${this.baseUrl}/dependencies`,
      { headers: this.getHeaders() }
    );
  }

  createDependency(payload: {
    predecessorId: number;
    successorId: number;
    dependencyType?: string;
    lagDays?: number;
  }): Observable<any> {
    return this.http.post<any>(
      `${this.baseUrl}/dependencies`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  validateDependency(payload: {
    predecessorId: number;
    successorId: number;
  }): Observable<any> {
    return this.http.post<any>(
      `${this.baseUrl}/dependencies/validate`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  deleteDependency(id: number): Observable<any> {
    return this.http.delete<any>(
      `${this.baseUrl}/dependencies/${id}`,
      { headers: this.getHeaders() }
    );
  }

  runSimulation(payload: {
    scenario: {
      targetTaskId: number;
      changeType: string;
      value: any;
      description?: string;
    };
    projectName?: string;
  }): Observable<{ success: boolean; data: SimulationResult }> {
    return this.http.post<{ success: boolean; data: SimulationResult }>(
      `${this.baseUrl}/simulator/simulate`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  parseNaturalLanguage(query: string): Observable<{ success: boolean; data: any }> {
    return this.http.post<{ success: boolean; data: any }>(
      `${this.baseUrl}/simulator/ai-parse`,
      { query },
      { headers: this.getHeaders() }
    );
  }

  explainImpact(simulationResult: SimulationResult): Observable<{ success: boolean; data: AIExplanation }> {
    return this.http.post<{ success: boolean; data: AIExplanation }>(
      `${this.baseUrl}/simulator/ai-explain`,
      { simulationResult },
      { headers: this.getHeaders() }
    );
  }

  compareScenarios(scenarios: any[], projectName?: string): Observable<{ success: boolean; data: any[] }> {
    return this.http.post<{ success: boolean; data: any[] }>(
      `${this.baseUrl}/simulator/compare`,
      { scenarios, projectName },
      { headers: this.getHeaders() }
    );
  }

  applySchedule(updatedTasks: any[]): Observable<{ success: boolean; message: string; appliedCount: number }> {
    return this.http.post<{ success: boolean; message: string; appliedCount: number }>(
      `${this.baseUrl}/simulator/apply`,
      { confirmation: true, updatedTasks },
      { headers: this.getHeaders() }
    );
  }
}

