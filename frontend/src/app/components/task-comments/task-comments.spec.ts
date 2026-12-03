import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimpleChange } from '@angular/core';
import { of, throwError } from 'rxjs';
import { TaskCommentsComponent } from './task-comments';
import { CommentService } from '../../services/comment.service';
import { TaskComment } from '../../models/task-comment.model';

describe('TaskCommentsComponent', () => {
  let component: TaskCommentsComponent;
  let fixture: ComponentFixture<TaskCommentsComponent>;
  let commentServiceSpy: { getCommentsByTaskId: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    commentServiceSpy = {
      getCommentsByTaskId: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [TaskCommentsComponent],
      providers: [{ provide: CommentService, useValue: commentServiceSpy }]
    }).compileComponents();

    fixture = TestBed.createComponent(TaskCommentsComponent);
    component = fixture.componentInstance;
  });

  it('should display empty state when no comments are returned', () => {
    commentServiceSpy.getCommentsByTaskId.mockReturnValue(of([]));
    component.taskId = 1;
    component.ngOnChanges({
      taskId: new SimpleChange(null, 1, true)
    });
    fixture.detectChanges();

    const emptyEl = fixture.nativeElement.querySelector('.comments-empty');
    expect(emptyEl?.textContent).toContain('No updates yet. Start the discussion!');
  });

  it('should sort comments chronologically, render initials, and show edited indicator', () => {
    const mockComments: TaskComment[] = [
      {
        id: 2,
        task_id: 1,
        author_name: 'Jane Smith',
        message: 'Second message',
        created_at: '2026-12-01T14:30:00',
        updated_at: '2026-12-01T14:45:00'
      },
      {
        id: 1,
        task_id: 1,
        author_name: 'Alex Morgan',
        message: 'First message',
        created_at: '2026-12-01T13:15:00',
        updated_at: '2026-12-01T13:15:00'
      }
    ];

    commentServiceSpy.getCommentsByTaskId.mockReturnValue(of(mockComments));
    component.taskId = 1;
    component.ngOnChanges({
      taskId: new SimpleChange(null, 1, true)
    });
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('.comment-card');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('Alex Morgan');
    expect(cards[0].querySelector('.author-avatar')?.textContent?.trim()).toBe('AM');
    expect(cards[0].querySelector('.comment-edited')).toBeNull();

    expect(cards[1].textContent).toContain('Jane Smith');
    expect(cards[1].querySelector('.author-avatar')?.textContent?.trim()).toBe('JS');
    expect(cards[1].querySelector('.comment-edited')?.textContent).toContain('(edited)');
  });

  it('should display error message when fetching comments fails', () => {
    commentServiceSpy.getCommentsByTaskId.mockReturnValue(
      throwError(() => new Error('Network error'))
    );
    component.taskId = 1;
    component.ngOnChanges({
      taskId: new SimpleChange(null, 1, true)
    });
    fixture.detectChanges();

    const errorEl = fixture.nativeElement.querySelector('.comments-error');
    expect(errorEl?.textContent).toContain('Unable to load comments right now');
  });
});
