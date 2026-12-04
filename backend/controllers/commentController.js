
const db = require('../config/db');

// GET COMMENTS FOR A TASK
const getComments = async (req, res) => {
    try {
        const userId = req.user?.id;
        const taskId = req.params.taskId;

        const [tasks] = await db.execute(
            `SELECT task_id FROM tasks
             WHERE task_id = ? AND user_id = ?`,
            [taskId, userId]
        );

        if (tasks.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const [comments] = await db.execute(
            `SELECT id, task_id, author_name, comment_text,
                    created_at, updated_at
             FROM task_comments
             WHERE task_id = ?
             ORDER BY created_at ASC, id ASC`,
            [taskId]
        );

        return res.status(200).json({
            success: true,
            count: comments.length,
            comments
        });

    } catch (error) {
        console.error('GET COMMENTS ERROR:', error);
        return res.status(500).json({
            success: false,
            message: 'Could not retrieve comments'
        });
    }
};

// CREATE A COMMENT
const createComment = async (req, res) => {
    try {
        const userId = req.user?.id;
        const taskId = req.params.taskId;
        const { comment_text } = req.body;

        if (!comment_text || typeof comment_text !== 'string' || !comment_text.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Comment cannot be empty'
            });
        }

        const [tasks] = await db.execute(
            `SELECT task_id FROM tasks
             WHERE task_id = ? AND user_id = ?`,
            [taskId, userId]
        );

        if (tasks.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const [users] = await db.execute(
            `SELECT name FROM users WHERE user_id = ?`,
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const authorName = users[0].name;

        const [result] = await db.execute(
            `INSERT INTO task_comments
             (task_id, author_name, comment_text)
             VALUES (?, ?, ?)`,
            [taskId, authorName, comment_text.trim()]
        );

        const [comments] = await db.execute(
            `SELECT id, task_id, author_name, comment_text,
                    created_at, updated_at
             FROM task_comments
             WHERE id = ?`,
            [result.insertId]
        );

        return res.status(201).json({
            success: true,
            message: 'Comment added successfully',
            comment: comments[0]
        });

    } catch (error) {
        console.error('CREATE COMMENT ERROR:', error);
        return res.status(500).json({
            success: false,
            message: 'Could not create comment'
        });
    }
};

// UPDATE COMMENT
const updateComment = async (req, res) => {
    try {
        const { commentId } = req.params;
        const { comment_text } = req.body;

        if (!comment_text || typeof comment_text !== 'string' || !comment_text.trim()) {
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
    getComments,
    createComment,
    updateComment,
    deleteComment
};
