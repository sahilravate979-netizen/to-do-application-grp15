const db = require('../config/db');
const DAGService = require('../services/dagService');

// 1. GET ALL DEPENDENCIES
const getDependencies = async (req, res) => {
  try {
    const userId = req.user?.id || 1;

    // Get all tasks for user first
    const [tasks] = await db.execute(
      `SELECT task_id FROM tasks WHERE user_id = ?`,
      [userId]
    );
    const userTaskIds = new Set(tasks.map(t => Number(t.task_id)));

    const [deps] = await db.execute(
      `SELECT d.dependency_id, d.predecessor_id, d.successor_id, d.dependency_type, d.lag_days, d.created_at,
              t1.title AS predecessor_title, t2.title AS successor_title
       FROM task_dependencies d
       JOIN tasks t1 ON d.predecessor_id = t1.task_id
       JOIN tasks t2 ON d.successor_id = t2.task_id
       WHERE t1.user_id = ? AND t2.user_id = ?`,
      [userId, userId]
    );

    return res.status(200).json({
      success: true,
      count: deps.length,
      data: deps
    });
  } catch (error) {
    console.error('Get Dependencies Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching dependencies'
    });
  }
};

// 2. VALIDATE A POTENTIAL DEPENDENCY
const validateDependency = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const { predecessorId, successorId } = req.body;

    const [tasks] = await db.execute(`SELECT task_id, title FROM tasks WHERE user_id = ?`, [userId]);
    const [dependencies] = await db.execute(`SELECT * FROM task_dependencies`);

    const dag = new DAGService(tasks, dependencies);
    const validation = dag.validateNewDependency(predecessorId, successorId);

    return res.status(200).json({
      success: true,
      ...validation
    });
  } catch (error) {
    console.error('Validate Dependency Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Validation failed'
    });
  }
};

// 3. CREATE DEPENDENCY
const createDependency = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const { predecessorId, successorId, dependencyType = 'FS', lagDays = 0 } = req.body;

    if (!predecessorId || !successorId) {
      return res.status(400).json({
        success: false,
        message: 'Predecessor ID and Successor ID are required'
      });
    }

    const [tasks] = await db.execute(`SELECT task_id, title FROM tasks WHERE user_id = ?`, [userId]);
    const [dependencies] = await db.execute(`SELECT * FROM task_dependencies`);

    const dag = new DAGService(tasks, dependencies);
    const validation = dag.validateNewDependency(predecessorId, successorId);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
        cycleRisk: validation.cycleRisk
      });
    }

    const [result] = await db.execute(
      `INSERT INTO task_dependencies (predecessor_id, successor_id, dependency_type, lag_days)
       VALUES (?, ?, ?, ?)`,
      [predecessorId, successorId, dependencyType, Number(lagDays) || 0]
    );

    return res.status(201).json({
      success: true,
      message: 'Dependency created successfully',
      data: {
        dependency_id: result.insertId,
        predecessor_id: Number(predecessorId),
        successor_id: Number(successorId),
        dependency_type: dependencyType,
        lag_days: Number(lagDays) || 0
      }
    });
  } catch (error) {
    console.error('Create Dependency Error:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'This dependency relationship already exists.'
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Server error while creating dependency'
    });
  }
};

// 4. DELETE DEPENDENCY
const deleteDependency = async (req, res) => {
  try {
    const depId = Number(req.params.id);

    const [result] = await db.execute(
      `DELETE FROM task_dependencies WHERE dependency_id = ?`,
      [depId]
    );

    return res.status(200).json({
      success: true,
      message: 'Dependency deleted successfully'
    });
  } catch (error) {
    console.error('Delete Dependency Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while deleting dependency'
    });
  }
};

module.exports = {
  getDependencies,
  validateDependency,
  createDependency,
  deleteDependency
};

