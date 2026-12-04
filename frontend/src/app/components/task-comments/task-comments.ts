import {
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CommentService } from '../../services/comment.service';
import { TaskComment } from '../../models/task-comment.model';

@Component({
  selector: 'app-task-comments',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './task-comments.html',
  styleUrl: './task-comments.css'
})
export class TaskCommentsComponent implements OnChanges {
  @Input() taskId: number | string | null = null;

  comments: TaskComment[] = [];
  isLoading = false;
  errorMessage = '';

  constructor(
    private commentService: CommentService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['taskId']) {
      this.fetchComments();
    }
  }

  fetchComments(): void {
    if (this.taskId === null || this.taskId === undefined || this.taskId === '') {
      this.comments = [];
      this.errorMessage = '';
      this.isLoading = false;
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.commentService.getCommentsByTaskId(this.taskId).subscribe({
      next: (response) => {
        const rawComments = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : [];

        const taskIdStr = String(this.taskId);
        const filtered = rawComments.filter((comment) => {
          const commentTaskId = comment.task_id ?? comment.taskId;
          return commentTaskId === undefined || String(commentTaskId) === taskIdStr;
        });

        this.comments = [...filtered].sort((a, b) => {
          const timeA = this.getTimestampMs(a);
          const timeB = this.getTimestampMs(b);
          return timeA - timeB;
        });

        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.comments = [];
        this.errorMessage = 'Unable to load comments right now. Please try again later.';
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  getAuthorName(comment: TaskComment): string {
    return (
      comment.author_name?.trim() ||
      comment.authorName?.trim() ||
      comment.user_name?.trim() ||
      'Unknown User'
    );
  }

  getAuthorInitials(comment: TaskComment): string {
    const name = this.getAuthorName(comment);
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return '?';
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  getCommentMessage(comment: TaskComment): string {
    return comment.message ?? comment.content ?? comment.comment ?? '';
  }

  getFormattedTimestamp(comment: TaskComment): string {
    const rawDate = comment.created_at ?? comment.createdAt;
    if (!rawDate) {
      return '';
    }
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(date);
  }

  isCommentEdited(comment: TaskComment): boolean {
    if (comment.is_edited === true || comment.isEdited === true) {
      return true;
    }

    const created = comment.created_at ?? comment.createdAt;
    const updated = comment.updated_at ?? comment.updatedAt;
    if (!created || !updated) {
      return false;
    }

    const createdMs = new Date(created).getTime();
    const updatedMs = new Date(updated).getTime();
    if (Number.isNaN(createdMs) || Number.isNaN(updatedMs)) {
      return false;
    }

    return updatedMs > createdMs;
  }

  trackByComment(index: number, comment: TaskComment): number | string {
    return comment.id ?? comment.comment_id ?? index;
  }

  private getTimestampMs(comment: TaskComment): number {
    const rawDate = comment.created_at ?? comment.createdAt;
    if (!rawDate) {
      return 0;
    }
    const ms = new Date(rawDate).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
}
