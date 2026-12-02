
const express = require('express');
const router = express.Router();

const {
  updateComment,
  deleteComment
} = require('../controllers/commentController');

router.put('/:commentId', updateComment);
router.delete('/:commentId', deleteComment);

module.exports = router;
