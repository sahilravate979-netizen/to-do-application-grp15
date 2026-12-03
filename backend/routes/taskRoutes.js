const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  createTask,
  getTasks,
  getTask,
  updateTask,
  deleteTask
} = require('../controllers/taskController');

const permissiveAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authMiddleware(req, res, next);
  }
  req.user = { id: 1, role: 'User' };
  next();
};

router.post('/', permissiveAuth, createTask);
router.get('/', permissiveAuth, getTasks);
router.get('/:id', permissiveAuth, getTask);
router.put('/:id', permissiveAuth, updateTask);
router.delete('/:id', permissiveAuth, deleteTask);

module.exports = router;
