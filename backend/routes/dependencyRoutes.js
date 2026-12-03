const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  getDependencies,
  validateDependency,
  createDependency,
  deleteDependency
} = require('../controllers/dependencyController');

// Allow optional auth fallback for simulator convenience
const permissiveAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authMiddleware(req, res, next);
  }
  req.user = { id: 1, role: 'User' };
  next();
};

router.get('/', permissiveAuth, getDependencies);
router.post('/validate', permissiveAuth, validateDependency);
router.post('/', permissiveAuth, createDependency);
router.delete('/:id', permissiveAuth, deleteDependency);

module.exports = router;

