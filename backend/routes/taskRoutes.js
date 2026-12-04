
const express = require('express');
const router = express.Router();

// Authentication middleware
const authMiddleware = require('../middleware/authMiddleware');

// Task controller functions
const {
    createTask,
    getTasks,
    getTask,
    updateTask,
    deleteTask
} = require('../controllers/taskController');

// Comment controller functions
const {
    getComments,
    createComment
} = require('../controllers/commentController');

// Protect all task and comment routes
router.use(authMiddleware);

// CREATE TASK
router.post('/', createTask);

// GET ALL TASKS
router.get('/', getTasks);

// GET SINGLE TASK
router.get('/:id', getTask);

// UPDATE TASK
router.put('/:id', updateTask);

// DELETE TASK
router.delete('/:id', deleteTask);

// GET COMMENTS FOR A TASK
router.get('/:taskId/comments', getComments);

// CREATE COMMENT FOR A TASK
router.post('/:taskId/comments', createComment);

module.exports = router;
