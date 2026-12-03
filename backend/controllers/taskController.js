const db = require('../config/db');

// 1. CREATE TASK
const createTask = async (req, res) => {
  try {
    const { title, description, priority, status, dueDate, deadline, startDate, start_date, durationDays, duration_days, projectName, project_name } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Task title is required'
      });
    }

    const userId = req.user?.id || 1;
    const taskTitle = title.trim();
    const taskDesc = description || '';
    const taskStatus = status || 'Pending';
    const taskPriority = priority || 'Medium';
    const finalDeadline = deadline || dueDate || null;
    const finalStart = startDate || start_date || new Date().toISOString().split('T')[0];
    const finalDuration = Number(durationDays || duration_days) || 1;
    const finalProject = projectName || project_name || 'Main Project';

    const [result] = await db.execute(
      `INSERT INTO tasks (user_id, title, description, status, priority, deadline, start_date, duration_days, project_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, taskTitle, taskDesc, taskStatus, taskPriority, finalDeadline, finalStart, finalDuration, finalProject]
    );

    const newTask = {
      task_id: result.insertId,
      id: result.insertId,
      user_id: userId,
      title: taskTitle,
      description: taskDesc,
      status: taskStatus,
      priority: taskPriority,
      deadline: finalDeadline,
      dueDate: finalDeadline,
      start_date: finalStart,
      duration_days: finalDuration,
      project_name: finalProject,
      created_at: new Date()
    };

    return res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: newTask
    });
  } catch (error) {
    console.error('Create Task Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while creating task'
    });
  }
};

// 2. GET ALL TASKS
const getTasks = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const [tasks] = await db.execute(
      `SELECT task_id, task_id AS id, user_id, title, description, status, priority, deadline,
              deadline AS dueDate, start_date, duration_days, project_name, created_at
       FROM tasks WHERE user_id = ? ORDER BY task_id ASC`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasks
    });
  } catch (error) {
    console.error('Get Tasks Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching tasks'
    });
  }
};

// 3. GET SINGLE TASK
const getTask = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const taskId = Number(req.params.id);

    const [tasks] = await db.execute(
      `SELECT task_id, task_id AS id, user_id, title, description, status, priority, deadline,
              deadline AS dueDate, start_date, duration_days, project_name, created_at
       FROM tasks WHERE user_id = ? AND task_id = ?`,
      [userId, taskId]
    );

    if (tasks.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: tasks[0]
    });
  } catch (error) {
    console.error('Get Task Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching task'
    });
  }
};

// 4. UPDATE TASK
const updateTask = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const taskId = Number(req.params.id);

    // Check task existence
    const [existing] = await db.execute(
      `SELECT * FROM tasks WHERE user_id = ? AND task_id = ?`,
      [userId, taskId]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    const current = existing[0];
    const { title, description, priority, status, dueDate, deadline, startDate, start_date, durationDays, duration_days, projectName, project_name } = req.body;

    const newStatus = status !== undefined ? status : current.status;
    const newStart = (startDate || start_date) !== undefined ? (startDate || start_date) : current.start_date;
    const newDeadline = (deadline || dueDate) !== undefined ? (deadline || dueDate) : current.deadline;
    const newDuration = (durationDays || duration_days) !== undefined ? Number(durationDays || duration_days) : current.duration_days;

    await db.execute(
      `UPDATE tasks SET status = ?, start_date = ?, deadline = ?, duration_days = ? WHERE task_id = ?`,
      [newStatus, newStart, newDeadline, newDuration, taskId]
    );

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: {
        ...current,
        status: newStatus,
        start_date: newStart,
        deadline: newDeadline,
        duration_days: newDuration
      }
    });
  } catch (error) {
    console.error('Update Task Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while updating task'
    });
  }
};

// 5. DELETE TASK
const deleteTask = async (req, res) => {
  try {
    const userId = req.user?.id || 1;
    const taskId = Number(req.params.id);

    const [existing] = await db.execute(
      `SELECT * FROM tasks WHERE user_id = ? AND task_id = ?`,
      [userId, taskId]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    await db.execute(
      `DELETE FROM tasks WHERE task_id = ?`,
      [taskId]
    );

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
      data: existing[0]
    });
  } catch (error) {
    console.error('Delete Task Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while deleting task'
    });
  }
};

module.exports = {
  createTask,
  getTasks,
  getTask,
  updateTask,
  deleteTask
};
