
import {
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { CommentService } from '../../services/comment.service';
import { TaskComment } from '../../services/comment';

@Component({
  selector: 'app-task-comments',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './task-comments.html',
  styleUrl: './task-comments.css'
})
export class TaskCommentsComponent implements OnChanges {

  @Input() taskId: number | null = null;
  @Input() taskTitle = '';

  comments: TaskComment[] = [];

  newCommentText = '';
  editedText = '';

  editingCommentId: number | null = null;

  isLoading = false;
  isSubmitting = false;

  errorMessage = '';

  private temporaryIdCounter = 0;

  constructor(
    private commentService: CommentService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['taskId']) {
      this.fetchComments();
    }
  }

  // FETCH COMMENTS
  fetchComments(): void {

    if (!this.taskId) {
      this.comments = [];
      this.cdr.detectChanges();
      return;
    }

    const requestedTaskId = this.taskId;

    this.isLoading = true;
    this.errorMessage = '';

    this.commentService
      .getComments(requestedTaskId)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({

        next: (comments) => {

          if (this.taskId !== requestedTaskId) {
            return;
          }

          this.comments = [...comments];

          console.log('Comments loaded:', comments);

          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error('Fetch comments error:', error);

          this.errorMessage = 'Unable to load comments.';

          this.cdr.detectChanges();
        }

      });
  }

  // ADD COMMENT
  addComment(): void {

    const text = this.newCommentText.trim();

    if (!text || !this.taskId || this.isSubmitting) {
      return;
    }

    const currentTaskId = this.taskId;

    const temporaryId =
      `temp-${Date.now()}-${++this.temporaryIdCounter}`;

    const temporaryComment: TaskComment = {

      task_id: currentTaskId,
      author_name: 'You',
      comment_text: text,
      created_at: new Date().toISOString(),
      clientTempId: temporaryId

    };

    // Show comment immediately
    this.comments = [
      ...this.comments,
      temporaryComment
    ];

    this.newCommentText = '';
    this.isSubmitting = true;
    this.errorMessage = '';

    this.cdr.detectChanges();

    console.log('1. Sending comment:', text);

    this.commentService
      .addComment(currentTaskId, text)
      .pipe(
        finalize(() => {

          this.isSubmitting = false;

          console.log('4. Comment request finalized');

          this.cdr.detectChanges();

        })
      )
      .subscribe({

        next: (savedComment) => {

          console.log(
            '2. Backend response received:',
            savedComment
          );

          // Replace temporary comment with database comment
          this.comments = this.comments.map(comment => {

            if (comment.clientTempId === temporaryId) {

              return {
                ...savedComment,
                clientTempId: undefined
              };

            }

            return comment;

          });

          console.log(
            'Temporary comment replaced successfully'
          );

          this.cdr.detectChanges();

        },

        error: (error) => {

          console.error('Add comment failed:', error);

          this.comments = this.comments.filter(
            comment => comment.clientTempId !== temporaryId
          );

          this.newCommentText = text;

          this.errorMessage =
            'Unable to save comment. Please try again.';

          this.cdr.detectChanges();

        },

        complete: () => {

          console.log(
            '5. Add comment request completed successfully'
          );

          this.cdr.detectChanges();

        }

      });
  }

  // START EDIT
  startEdit(comment: TaskComment): void {

    if (comment.id == null || comment.clientTempId) {
      return;
    }

    this.editingCommentId = comment.id;
    this.editedText = comment.comment_text;

    this.cdr.detectChanges();
  }

  // CANCEL EDIT
  cancelEdit(): void {

    this.editingCommentId = null;
    this.editedText = '';

    this.cdr.detectChanges();
  }

  // SAVE EDIT
  saveEdit(commentId: number): void {

    const text = this.editedText.trim();

    if (!text) {
      return;
    }

    const originalComment = this.comments.find(
      comment => comment.id === commentId
    );

    if (!originalComment) {
      return;
    }

    const previousText = originalComment.comment_text;
    const previousUpdatedAt = originalComment.updated_at;

    // Update immediately
    this.comments = this.comments.map(comment =>
      comment.id === commentId
        ? { ...comment, comment_text: text }
        : comment
    );

    this.errorMessage = '';

    this.cdr.detectChanges();

    this.commentService
      .editComment(commentId, text)
      .subscribe({

        next: () => {

          this.comments = this.comments.map(comment =>
            comment.id === commentId
              ? {
                  ...comment,
                  updated_at: new Date().toISOString()
                }
              : comment
          );

          this.cancelEdit();

          console.log('Comment updated successfully');

          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error('Edit comment error:', error);

          this.comments = this.comments.map(comment =>
            comment.id === commentId
              ? {
                  ...comment,
                  comment_text: previousText,
                  updated_at: previousUpdatedAt
                }
              : comment
          );

          this.errorMessage = 'Unable to update comment.';

          this.cdr.detectChanges();
        }

      });
  }

  // DELETE COMMENT
  deleteComment(commentId: number): void {

    if (!confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    const deletedComment = this.comments.find(
      comment => comment.id === commentId
    );

    if (!deletedComment) {
      return;
    }

    // Remove immediately
    this.comments = this.comments.filter(
      comment => comment.id !== commentId
    );

    this.errorMessage = '';

    this.cdr.detectChanges();

    this.commentService
      .deleteComment(commentId)
      .subscribe({

        next: () => {

          if (this.editingCommentId === commentId) {
            this.cancelEdit();
          }

          console.log('Comment deleted successfully');

          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error('Delete comment error:', error);

          this.comments = [
            ...this.comments,
            deletedComment
          ].sort((a, b) => {

            const dateA = new Date(
              a.created_at || ''
            ).getTime();

            const dateB = new Date(
              b.created_at || ''
            ).getTime();

            return dateA - dateB;
          });

          this.errorMessage = 'Unable to delete comment.';

          this.cdr.detectChanges();
        }

      });
  }

  // ENTER KEY
  onKeyDown(event: KeyboardEvent): void {

    if (event.key === 'Enter' && !event.shiftKey) {

      event.preventDefault();

      this.addComment();
    }
  }
}