const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const taskRoutes = require('./routes/taskRoutes');
const dependencyRoutes = require('./routes/dependencyRoutes');
const simulatorRoutes = require('./routes/simulatorRoutes');
const benchmarkRoutes = require('./routes/benchmarkRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// Initialize Database & Safe Migrations
db.initDatabase();

// Route Mounts
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/dependencies', dependencyRoutes);
app.use('/api/simulator', simulatorRoutes);
app.use('/api/benchmark', benchmarkRoutes);

app.get('/', (req, res) => {
  res.json({
    status: 'online',
    application: 'TaskFlow AI Task Impact Simulator Backend',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      admin: '/api/admin',
      tasks: '/api/tasks',
      dependencies: '/api/dependencies',
      simulator: '/api/simulator',
      benchmark: '/api/benchmark'
    }
  });
});

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`TaskFlow Server running on port ${PORT}`);
});

module.exports = { app, server };
