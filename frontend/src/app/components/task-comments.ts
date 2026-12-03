import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface TaskComment {
  id: number;
  task_id: number;
  author_name: string;
  comment_text: string;
  created_at: string;
  updated_at?: string | null;
}

@Component({
  selector: 'app-task-comments',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './task-comments.html',
  styleUrl: './task-comments.css'
})
export class TaskCommentsComponent implements OnInit {
  @Input() taskId: number = 1;
  @Input() taskTitle: string = 'Sample Task';
  @Input() currentUserName: string = 'Vaibhav';
  @Output() close = new EventEmitter<void>();
  @Output() commentCountChange = new EventEmitter<number>();

  // Temporary mock data so you can build & test immediately
  comments: TaskComment[] = [
    {
      id: 1,
      task_id: 1,
      author_name: 'Sahil',
      comment_text: 'Database schema is ready for testing.',
      created_at: new Date(Date.now() - 3600000).toISOString(),
      updated_at: null
    },
    {
      id: 2,
      task_id: 1,
      author_name: 'Vaibhav',
      comment_text: 'Working on the interactive comment input and edit/delete controls.',
      created_at: new Date(Date.now() - 1800000).toISOString(),
      updated_at: null
    }
  ];

  // Member 7: Add Comment state
  newCommentText: string = '';
  isSubmitting: boolean = false;

  // Member 7: Inline Edit state
  editingCommentId: number | null = null;
  editedText: string = '';

  ngOnInit(): void {
    // TODO: Wire commentService.getComments(this.taskId) once PR #13 merges
  }

  // 1. ADD COMMENT
  addComment(): void {
    const trimmed = this.newCommentText.trim();
    if (!trimmed || this.isSubmitting) return;

    this.isSubmitting = true;

    const created: TaskComment = {
      id: Date.now(),
      task_id: this.taskId,
      author_name: this.currentUserName,
      comment_text: trimmed,
      created_at: new Date().toISOString(),
      updated_at: null
    };

    this.comments.push(created);
    this.newCommentText = '';
    this.isSubmitting = false;
    this.commentCountChange.emit(this.comments.length);
  }

  // Press Enter (without Shift) to submit
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.addComment();
    }
  }

  // 2. START INLINE EDIT
  startEdit(comment: TaskComment): void {
    this.editingCommentId = comment.id;
    this.editedText = comment.comment_text;
  }

  cancelEdit(): void {
    this.editingCommentId = null;
    this.editedText = '';
  }

  // 3. SAVE EDITED COMMENT
  saveEdit(commentId: number): void {
    const trimmed = this.editedText.trim();
    if (!trimmed) return;

    const target = this.comments.find(c => c.id === commentId);
    if (target) {
      target.comment_text = trimmed;
      target.updated_at = new Date().toISOString();
    }
    this.cancelEdit();
  }

  // 4. DELETE COMMENT
  deleteComment(commentId: number): void {
    this.comments = this.comments.filter(c => c.id !== commentId);
    if (this.editingCommentId === commentId) {
      this.cancelEdit();
    }
    this.commentCountChange.emit(this.comments.length);
  }
}