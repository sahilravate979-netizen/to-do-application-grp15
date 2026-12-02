
const db = require('../config/db');

// GET COMMENTS FOR A TASK
const getComments = async (req, res) => {
    try {
        const userId = req.user?.id;
        const taskId = req.params.taskId;

        // Check whether the task belongs to the logged-in user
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

        // Fetch comments in chronological order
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

        // Check whether the task belongs to the logged-in user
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

        // Get the logged-in user's name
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

        // Insert the comment
        const [result] = await db.execute(
            `INSERT INTO task_comments
             (task_id, author_name, comment_text)
             VALUES (?, ?, ?)`,
            [taskId, authorName, comment_text.trim()]
        );

        // Fetch the newly created comment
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


module.exports = {
    getComments,
    createComment
};
