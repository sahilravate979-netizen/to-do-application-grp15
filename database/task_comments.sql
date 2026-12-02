-- Insert sample comments only if they do not already exist
INSERT INTO task_comments (task_id, author_name, comment_text)
SELECT 1, 'Sahil', 'I have started working on this task.'
WHERE NOT EXISTS (
    SELECT 1 FROM task_comments
    WHERE task_id = 1
    AND author_name = 'Sahil'
    AND comment_text = 'I have started working on this task.'
);

INSERT INTO task_comments (task_id, author_name, comment_text)
SELECT 1, 'Rahul', 'I have completed the first part.'
WHERE NOT EXISTS (
    SELECT 1 FROM task_comments
    WHERE task_id = 1
    AND author_name = 'Rahul'
    AND comment_text = 'I have completed the first part.'
);

INSERT INTO task_comments (task_id, author_name, comment_text)
SELECT 1, 'Priya', 'I will review the task today.'
WHERE NOT EXISTS (
    SELECT 1 FROM task_comments
    WHERE task_id = 1
    AND author_name = 'Priya'
    AND comment_text = 'I will review the task today.'
);

INSERT INTO task_comments (task_id, author_name, comment_text)
SELECT 1, 'Sahil', 'Thank you. I will update the progress soon.'
WHERE NOT EXISTS (
    SELECT 1 FROM task_comments
    WHERE task_id = 1
    AND author_name = 'Sahil'
    AND comment_text = 'Thank you. I will update the progress soon.'
);