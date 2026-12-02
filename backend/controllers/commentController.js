
const db = require('../config/db');

// UPDATE COMMENT
const updateComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const { comment_text } = req.body;

    if (!comment_text || !comment_text.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Comment text cannot be empty'
      });
    }

    const [result] = await db.query(
      `UPDATE task_comments
       SET comment_text = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [comment_text.trim(), commentId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Comment updated successfully'
    });

  } catch (error) {
    console.error('Update Comment Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};


// DELETE COMMENT
const deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    const [result] = await db.query(
      'DELETE FROM task_comments WHERE id = ?',
      [commentId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Comment deleted successfully'
    });

  } catch (error) {
    console.error('Delete Comment Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};


module.exports = {
  updateComment,
  deleteComment
};
