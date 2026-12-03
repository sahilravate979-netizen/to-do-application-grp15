import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  SimulatorService,
  TaskItem,
  DependencyItem,
  SimulationResult,
  AIExplanation
} from '../../services/simulator.service';

@Component({
  selector: 'app-simulator',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './simulator.html',
  styleUrl: './simulator.css'
})
export class Simulator implements OnInit {
  // Data State
  allTasks: TaskItem[] = [];
  tasks: TaskItem[] = [];
  dependencies: DependencyItem[] = [];
  projects: string[] = [];
  selectedProject = 'All Projects';

  // What-If Form Controls
  selectedTaskId: number | null = null;
  changeType = 'DELAY';
  changeValue: any = 3;
  naturalQuery = 'What happens if I delay Database Design by 3 days?';

  // Quick Chips
  quickChips = [
    'What happens if I delay Database Design by 3 days?',
    'What if Backend Development takes 1 day less?',
    'What happens if Testing is delayed by 2 days?',
    'What if Database Design is marked Blocked?'
  ];

  // Simulation State
  simulationResult: SimulationResult | null = null;
  aiExplanation: AIExplanation | null = null;
  comparisonResults: any[] | null = null;

  // UI Flow & Modals
  isLoading = false;
  isSimulating = false;
  isAiExplaining = false;
  isComparing = false;
  isApplying = false;
  showConfirmModal = false;
  showDepModal = false;

  // New Dependency Form
  newDep = {
    predecessorId: 0,
    successorId: 0,
    dependencyType: 'FS',
    lagDays: 0
  };
  depValidationError = '';
  depValidationSuccess = '';

  // Banner Messages
  alertMessage = '';
  alertType: 'success' | 'error' | 'info' = 'info';

  constructor(
    private simulatorService: SimulatorService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading = true;
    this.simulatorService.getTasks().subscribe({
      next: (res) => {
        this.allTasks = res.data || [];
        this.extractProjects();
        this.filterTasks();
        this.loadDependencies();
      },
      error: (err) => {
        console.error('Failed to load tasks:', err);
        this.isLoading = false;
        this.showAlert('Failed to connect to backend server. Operating with local fallback data.', 'error');
        this.loadLocalFallback();
      }
    });
  }

  loadDependencies(): void {
    this.simulatorService.getDependencies().subscribe({
      next: (res) => {
        this.dependencies = res.data || [];
        this.isLoading = false;
        // Run initial simulation for immediate visual delight
        if (this.tasks.length > 0) {
          this.selectedTaskId = Number(this.tasks[0].id || this.tasks[0].task_id);
          this.runSimulation();
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load dependencies:', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private extractProjects(): void {
    const projectSet = new Set<string>();
    this.allTasks.forEach(t => {
      if (t.project_name) projectSet.add(t.project_name);
    });
    this.projects = ['All Projects', ...Array.from(projectSet)];
  }

  filterTasks(): void {
    if (this.selectedProject === 'All Projects') {
      this.tasks = [...this.allTasks];
    } else {
      this.tasks = this.allTasks.filter(t => t.project_name === this.selectedProject);
    }

    if (this.tasks.length > 0 && (!this.selectedTaskId || !this.tasks.some(t => (t.id || t.task_id) === this.selectedTaskId))) {
      this.selectedTaskId = Number(this.tasks[0].id || this.tasks[0].task_id);
    }
  }

  onProjectChange(): void {
    this.filterTasks();
    this.runSimulation();
  }

  // --- What-If Natural Language AI Input ---
  applyChip(chipText: string): void {
    this.naturalQuery = chipText;
    this.askAI();
  }

  askAI(): void {
    if (!this.naturalQuery.trim()) return;

    this.isAiExplaining = true;
    this.showAlert('Gemini AI is parsing your question...', 'info');

    this.simulatorService.parseNaturalLanguage(this.naturalQuery).subscribe({
      next: (res) => {
        if (res.data) {
          const parsed = res.data;
          this.selectedTaskId = Number(parsed.targetTaskId);
          this.changeType = parsed.changeType;
          this.changeValue = parsed.value;
          this.showAlert(`Parsed: ${parsed.interpretation || 'Simulation configured.'}`, 'success');
          this.runSimulation();
        }
      },
      error: (err) => {
        console.error('Failed to parse query:', err);
        this.isAiExplaining = false;
        this.showAlert('Could not parse question automatically. Please set parameters manually.', 'error');
      }
    });
  }

  // --- Run What-If Deterministic Simulation ---
  runSimulation(): void {
    if (!this.selectedTaskId) return;

    this.isSimulating = true;
    const targetTask = this.tasks.find(t => Number(t.id || t.task_id) === Number(this.selectedTaskId));
    const targetTitle = targetTask ? targetTask.title : 'Task';

    const payload = {
      scenario: {
        targetTaskId: Number(this.selectedTaskId),
        changeType: this.changeType,
        value: this.changeValue,
        description: `Simulate ${this.changeType} on "${targetTitle}" by ${this.changeValue}`
      },
      projectName: this.selectedProject !== 'All Projects' ? this.selectedProject : undefined
    };

    this.simulatorService.runSimulation(payload).subscribe({
      next: (res) => {
        this.simulationResult = res.data;
        this.isSimulating = false;
        this.cdr.detectChanges();

        // Trigger AI Explanation for the deterministic output
        this.fetchAiExplanation(res.data);
      },
      error: (err) => {
        console.error('Simulation failed:', err);
        this.isSimulating = false;
        this.showAlert(err.error?.message || 'Simulation error. Check dependency relationships.', 'error');
        this.cdr.detectChanges();
      }
    });
  }

  private fetchAiExplanation(simData: SimulationResult): void {
    this.isAiExplaining = true;
    this.simulatorService.explainImpact(simData).subscribe({
      next: (res) => {
        this.aiExplanation = res.data;
        this.isAiExplaining = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('AI Explanation failed:', err);
        this.isAiExplaining = false;
        this.cdr.detectChanges();
      }
    });
  }

  // --- Multi-Scenario Comparison ---
  compareScenarios(): void {
    if (!this.selectedTaskId) return;

    this.isComparing = true;
    const targetId = Number(this.selectedTaskId);
    const targetTask = this.tasks.find(t => Number(t.id || t.task_id) === targetId);
    const title = targetTask ? targetTask.title : 'Task';

    const scenarios = [
      {
        id: 'Scenario-A',
        name: `Current Simulation (${this.changeType} ${this.changeValue}d)`,
        targetTaskId: targetId,
        changeType: this.changeType,
        value: this.changeValue
      },
      {
        id: 'Scenario-B',
        name: `Minor Slip (${this.changeType} 1d)`,
        targetTaskId: targetId,
        changeType: 'DELAY',
        value: 1
      },
      {
        id: 'Scenario-C',
        name: `Fast-Track / Compress Duration (-1d)`,
        targetTaskId: targetId,
        changeType: 'DURATION_CHANGE',
        value: Math.max(1, (targetTask?.duration_days || 2) - 1)
      }
    ];

    this.simulatorService.compareScenarios(scenarios, this.selectedProject !== 'All Projects' ? this.selectedProject : undefined).subscribe({
      next: (res) => {
        this.comparisonResults = res.data || [];
        this.isComparing = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Scenario comparison failed:', err);
        this.isComparing = false;
        this.cdr.detectChanges();
      }
    });
  }

  // --- Apply / Discard Schedule Actions ---
  openApplyModal(): void {
    if (!this.simulationResult) return;
    this.showConfirmModal = true;
  }

  closeApplyModal(): void {
    this.showConfirmModal = false;
  }

  confirmApply(): void {
    if (!this.simulationResult) return;

    this.isApplying = true;
    const updatedTasks = this.simulationResult.simulated.tasks.map(t => ({
      id: t.id,
      startDate: t.startDate,
      endDate: t.endDate,
      durationDays: t.durationDays
    }));

    this.simulatorService.applySchedule(updatedTasks).subscribe({
      next: (res) => {
        this.isApplying = false;
        this.showConfirmModal = false;
        this.showAlert(`Schedule saved! Successfully updated ${res.appliedCount} task(s) in the database.`, 'success');
        this.loadData();
      },
      error: (err) => {
        console.error('Apply schedule failed:', err);
        this.isApplying = false;
        this.showConfirmModal = false;
        this.showAlert('Failed to save schedule changes to database.', 'error');
      }
    });
  }

  discardSimulation(): void {
    this.simulationResult = null;
    this.aiExplanation = null;
    this.comparisonResults = null;
    this.changeValue = 3;
    this.showAlert('Simulation discarded. Schedule returned to baseline.', 'info');
    this.runSimulation();
  }

  // --- Dependency Management ---
  openDepModal(): void {
    this.depValidationError = '';
    this.depValidationSuccess = '';
    if (this.tasks.length >= 2) {
      this.newDep.predecessorId = Number(this.tasks[0].id || this.tasks[0].task_id);
      this.newDep.successorId = Number(this.tasks[1].id || this.tasks[1].task_id);
    }
    this.showDepModal = true;
  }

  closeDepModal(): void {
    this.showDepModal = false;
  }

  validateProposedDependency(): void {
    this.depValidationError = '';
    this.depValidationSuccess = '';

    if (!this.newDep.predecessorId || !this.newDep.successorId) return;

    this.simulatorService.validateDependency({
      predecessorId: this.newDep.predecessorId,
      successorId: this.newDep.successorId
    }).subscribe({
      next: (res) => {
        if (!res.valid) {
          this.depValidationError = res.error || 'Invalid dependency';
        } else {
          this.depValidationSuccess = 'Valid dependency. Directed Acyclic Graph constraints satisfied.';
        }
      },
      error: (err) => {
        this.depValidationError = err.error?.message || 'Validation request failed';
      }
    });
  }

  submitNewDependency(): void {
    this.depValidationError = '';
    this.depValidationSuccess = '';

    this.simulatorService.createDependency(this.newDep).subscribe({
      next: () => {
        this.showAlert('Task dependency added successfully!', 'success');
        this.showDepModal = false;
        this.loadDependencies();
      },
      error: (err) => {
        this.depValidationError = err.error?.message || 'Failed to add dependency';
      }
    });
  }

  deleteDependency(id: number): void {
    if (!confirm('Are you sure you want to remove this dependency relationship?')) return;

    this.simulatorService.deleteDependency(id).subscribe({
      next: () => {
        this.showAlert('Dependency removed.', 'info');
        this.loadDependencies();
      },
      error: (err) => {
        this.showAlert('Failed to delete dependency.', 'error');
      }
    });
  }

  // --- Timeline / Gantt Calculation Helpers ---
  getTimelineRange(): { minTime: number; totalDays: number } {
    if (!this.simulationResult) return { minTime: Date.now(), totalDays: 14 };

    let minDate = new Date('2099-01-01').getTime();
    let maxDate = new Date('1970-01-01').getTime();

    const allDates: string[] = [];
    this.simulationResult.baseline.tasks.forEach(t => {
      if (t.startDate) allDates.push(t.startDate);
      if (t.endDate) allDates.push(t.endDate);
      if (t.deadline) allDates.push(t.deadline);
    });
    this.simulationResult.simulated.tasks.forEach(t => {
      if (t.startDate) allDates.push(t.startDate);
      if (t.endDate) allDates.push(t.endDate);
      if (t.deadline) allDates.push(t.deadline);
    });

    allDates.forEach(d => {
      const time = new Date(d).getTime();
      if (!isNaN(time)) {
        if (time < minDate) minDate = time;
        if (time > maxDate) maxDate = time;
      }
    });

    const dayMs = 24 * 60 * 60 * 1000;
    const totalDays = Math.max(7, Math.ceil((maxDate - minDate) / dayMs) + 3);
    return { minTime: minDate, totalDays };
  }

  getBarOffsetPercent(dateStr?: string): number {
    if (!dateStr) return 0;
    const { minTime, totalDays } = this.getTimelineRange();
    const time = new Date(dateStr).getTime();
    if (isNaN(time)) return 0;
    const dayMs = 24 * 60 * 60 * 1000;
    const offsetDays = Math.max(0, (time - minTime) / dayMs);
    return Math.min(95, Math.max(0, (offsetDays / totalDays) * 100));
  }

  getBarWidthPercent(durationDays: number): number {
    const { totalDays } = this.getTimelineRange();
    const days = Math.max(1, Number(durationDays) || 1);
    return Math.min(100, Math.max(3, (days / totalDays) * 100));
  }

  showAlert(msg: string, type: 'success' | 'error' | 'info' = 'info'): void {
    this.alertMessage = msg;
    this.alertType = type;
    setTimeout(() => {
      if (this.alertMessage === msg) {
        this.alertMessage = '';
      }
    }, 6000);
  }

  // Fallback demo tasks if backend server isn't running
  private loadLocalFallback(): void {
    this.allTasks = [
      { id: 1, title: 'Database Design', start_date: '2026-11-25', deadline: '2026-11-27', duration_days: 2, status: 'Pending', priority: 'High', project_name: 'E-Commerce Platform' },
      { id: 2, title: 'Backend Development', start_date: '2026-11-27', deadline: '2026-11-29', duration_days: 2, status: 'Pending', priority: 'High', project_name: 'E-Commerce Platform' },
      { id: 3, title: 'Frontend Development', start_date: '2026-11-27', deadline: '2026-11-30', duration_days: 3, status: 'Pending', priority: 'Medium', project_name: 'E-Commerce Platform' },
      { id: 4, title: 'Testing', start_date: '2026-11-30', deadline: '2026-12-02', duration_days: 3, status: 'Pending', priority: 'High', project_name: 'E-Commerce Platform' },
      { id: 5, title: 'Final Submission', start_date: '2026-12-03', deadline: '2026-12-05', duration_days: 2, status: 'Pending', priority: 'High', project_name: 'E-Commerce Platform' },
      { id: 6, title: 'Documentation', start_date: '2026-11-26', deadline: '2026-12-04', duration_days: 3, status: 'Pending', priority: 'Low', project_name: 'E-Commerce Platform' }
    ];
    this.extractProjects();
    this.filterTasks();
    this.dependencies = [
      { dependency_id: 1, predecessor_id: 1, successor_id: 2, dependency_type: 'FS', lag_days: 0 },
      { dependency_id: 2, predecessor_id: 2, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
      { dependency_id: 3, predecessor_id: 3, successor_id: 4, dependency_type: 'FS', lag_days: 0 },
      { dependency_id: 4, predecessor_id: 4, successor_id: 5, dependency_type: 'FS', lag_days: 0 }
    ];
    this.selectedTaskId = 1;
    this.cdr.detectChanges();
  }
}

