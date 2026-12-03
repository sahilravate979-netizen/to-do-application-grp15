/**
 * Directed Acyclic Graph (DAG) Service
 * Manages task dependencies, topological sorting, and cycle detection.
 */

class DAGService {
  /**
   * @param {Array<Object>} tasks - List of task objects with id / task_id
   * @param {Array<Object>} dependencies - List of dependency objects with predecessor_id and successor_id
   */
  constructor(tasks = [], dependencies = []) {
    this.tasks = tasks;
    this.dependencies = dependencies;

    // Node lookup: normalize IDs as numbers/strings
    this.taskMap = new Map();
    tasks.forEach(t => {
      const id = Number(t.id || t.task_id);
      this.taskMap.set(id, { ...t, id });
    });

    // Graph representations
    this.adjList = new Map(); // pred -> Set of succs
    this.revAdjList = new Map(); // succ -> Set of preds
    this.depMetadata = new Map(); // "pred->succ" -> { dependency_type, lag_days }

    this.buildGraph();
  }

  buildGraph() {
    // Initialize empty sets for all tasks
    for (const id of this.taskMap.keys()) {
      this.adjList.set(id, new Set());
      this.revAdjList.set(id, new Set());
    }

    // Add edges
    for (const dep of this.dependencies) {
      const pred = Number(dep.predecessor_id);
      const succ = Number(dep.successor_id);

      if (!this.adjList.has(pred)) this.adjList.set(pred, new Set());
      if (!this.revAdjList.has(succ)) this.revAdjList.set(succ, new Set());

      this.adjList.get(pred).add(succ);
      this.revAdjList.get(succ).add(pred);

      const key = `${pred}->${succ}`;
      this.depMetadata.set(key, {
        type: dep.dependency_type || 'FS',
        lag: Number(dep.lag_days || 0)
      });
    }
  }

  /**
   * Validates if adding a dependency (predecessor -> successor) is permitted.
   * Checks self-dependency, duplicate dependency, existence, and cycle formation.
   */
  validateNewDependency(predId, succId) {
    predId = Number(predId);
    succId = Number(succId);

    if (predId === succId) {
      return {
        valid: false,
        error: 'A task cannot depend on itself (Self-dependency forbidden).'
      };
    }

    if (!this.taskMap.has(predId)) {
      return {
        valid: false,
        error: `Predecessor task (ID: ${predId}) does not exist.`
      };
    }

    if (!this.taskMap.has(succId)) {
      return {
        valid: false,
        error: `Successor task (ID: ${succId}) does not exist.`
      };
    }

    // Check if duplicate
    if (this.adjList.get(predId)?.has(succId)) {
      return {
        valid: false,
        error: 'This dependency already exists.'
      };
    }

    // Check if adding this edge creates a cycle (i.e. is predId reachable from succId already?)
    const reachableFromSucc = this.isReachable(succId, predId);
    if (reachableFromSucc) {
      const predTitle = this.taskMap.get(predId)?.title || `Task #${predId}`;
      const succTitle = this.taskMap.get(succId)?.title || `Task #${succId}`;
      return {
        valid: false,
        error: `Circular dependency detected: Making "${succTitle}" depend on "${predTitle}" creates a closed dependency cycle.`,
        cycleRisk: true
      };
    }

    return { valid: true };
  }

  /**
   * Checks if targetId is reachable from startId via existing edges
   */
  isReachable(startId, targetId) {
    if (startId === targetId) return true;
    const visited = new Set();
    const queue = [startId];

    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === targetId) return true;

      const neighbors = this.adjList.get(curr) || new Set();
      for (const next of neighbors) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return false;
  }

  /**
   * Detects cycles in the entire graph using DFS 3-coloring.
   * State: 0 = Unvisited, 1 = Visiting (current stack), 2 = Visited (done)
   */
  detectCycle() {
    const state = new Map();
    const parent = new Map();
    let cyclePath = null;

    for (const id of this.taskMap.keys()) {
      state.set(id, 0);
    }

    const dfs = (node) => {
      state.set(node, 1);
      const neighbors = this.adjList.get(node) || new Set();

      for (const next of neighbors) {
        if (state.get(next) === 1) {
          // Cycle found! Backtrack path
          cyclePath = [next, node];
          let curr = node;
          while (parent.has(curr) && parent.get(curr) !== next) {
            curr = parent.get(curr);
            cyclePath.push(curr);
          }
          cyclePath.push(next);
          cyclePath.reverse();
          return true;
        }

        if (state.get(next) === 0) {
          parent.set(next, node);
          if (dfs(next)) return true;
        }
      }

      state.set(node, 2);
      return false;
    };

    for (const id of this.taskMap.keys()) {
      if (state.get(id) === 0) {
        if (dfs(id)) {
          const namedCycle = cyclePath.map(id => ({
            id,
            title: this.taskMap.get(id)?.title || `Task #${id}`
          }));
          return { hasCycle: true, cycle: namedCycle };
        }
      }
    }

    return { hasCycle: false, cycle: [] };
  }

  /**
   * Returns tasks in topological order using Kahn's algorithm.
   * Tasks with 0 in-degrees are scheduled first.
   */
  topologicalSort() {
    const inDegree = new Map();
    for (const id of this.taskMap.keys()) {
      inDegree.set(id, 0);
    }

    for (const [pred, succs] of this.adjList.entries()) {
      for (const succ of succs) {
        inDegree.set(succ, (inDegree.get(succ) || 0) + 1);
      }
    }

    const queue = [];
    for (const [id, deg] of inDegree.entries()) {
      if (deg === 0) {
        queue.push(id);
      }
    }

    const sortedIds = [];
    while (queue.length > 0) {
      const curr = queue.shift();
      sortedIds.push(curr);

      const neighbors = this.adjList.get(curr) || new Set();
      for (const next of neighbors) {
        const newDeg = inDegree.get(next) - 1;
        inDegree.set(next, newDeg);
        if (newDeg === 0) {
          queue.push(next);
        }
      }
    }

    if (sortedIds.length !== this.taskMap.size) {
      throw new Error('Graph contains a circular dependency. Topological sort cannot be computed.');
    }

    return sortedIds.map(id => this.taskMap.get(id));
  }

  /**
   * Retrieves all downstream tasks directly or transitively affected by a task.
   */
  getDownstreamTasks(taskId) {
    taskId = Number(taskId);
    const affected = new Set();
    const queue = [taskId];

    while (queue.length > 0) {
      const curr = queue.shift();
      const successors = this.adjList.get(curr) || new Set();
      for (const succ of successors) {
        if (!affected.has(succ)) {
          affected.add(succ);
          queue.push(succ);
        }
      }
    }

    return Array.from(affected).map(id => this.taskMap.get(id));
  }

  /**
   * Retrieves all upstream tasks that a task directly or transitively depends on.
   */
  getUpstreamTasks(taskId) {
    taskId = Number(taskId);
    const ancestors = new Set();
    const queue = [taskId];

    while (queue.length > 0) {
      const curr = queue.shift();
      const predecessors = this.revAdjList.get(curr) || new Set();
      for (const pred of predecessors) {
        if (!ancestors.has(pred)) {
          ancestors.add(pred);
          queue.push(pred);
        }
      }
    }

    return Array.from(ancestors).map(id => this.taskMap.get(id));
  }

  /**
   * Get direct dependencies for a task with metadata
   */
  getDirectDependencies(taskId) {
    taskId = Number(taskId);
    const preds = Array.from(this.revAdjList.get(taskId) || []).map(predId => {
      const meta = this.depMetadata.get(`${predId}->${taskId}`) || { type: 'FS', lag: 0 };
      return {
        id: predId,
        title: this.taskMap.get(predId)?.title || `Task #${predId}`,
        dependencyType: meta.type,
        lagDays: meta.lag
      };
    });

    const succs = Array.from(this.adjList.get(taskId) || []).map(succId => {
      const meta = this.depMetadata.get(`${taskId}->${succId}`) || { type: 'FS', lag: 0 };
      return {
        id: succId,
        title: this.taskMap.get(succId)?.title || `Task #${succId}`,
        dependencyType: meta.type,
        lagDays: meta.lag
      };
    });

    return { predecessors: preds, successors: succs };
  }
}

module.exports = DAGService;

