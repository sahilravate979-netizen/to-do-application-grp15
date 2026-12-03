const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  runSimulation,
  parseQuery,
  explainSimulation,
  compareScenarios,
  applySimulation
} = require('../controllers/simulatorController');

const permissiveAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authMiddleware(req, res, next);
  }
  req.user = { id: 1, role: 'User' };
  next();
};

router.post('/simulate', permissiveAuth, runSimulation);
router.post('/ai-parse', permissiveAuth, parseQuery);
router.post('/ai-explain', permissiveAuth, explainSimulation);
router.post('/compare', permissiveAuth, compareScenarios);
router.post('/apply', permissiveAuth, applySimulation);

module.exports = router;

