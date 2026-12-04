
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';

import { TaskComment } from './comment';

interface ApiMessageResponse {
  success: boolean;
  message: string;
}

interface GetCommentsResponse {
  success: boolean;
  count: number;
  comments: TaskComment[];
}

interface AddCommentResponse {
  success: boolean;
  message: string;
  comment: TaskComment;
}

@Injectable({
  providedIn: 'root'
})
export class CommentService {

  private readonly baseUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');

    return token
      ? new HttpHeaders({
          Authorization: `Bearer ${token}`
        })
      : new HttpHeaders();
  }

  private handleRequest<T>(
    request: Observable<T>
  ): Observable<T> {

    return request.pipe(
      catchError(error => {
        console.error('Comment API error:', error);
        return throwError(() => error);
      })
    );
  }

  // GET COMMENTS
  getComments(taskId: number): Observable<TaskComment[]> {

    return this.handleRequest(
      this.http.get<GetCommentsResponse>(
        `${this.baseUrl}/tasks/${taskId}/comments`,
        {
          headers: this.getAuthHeaders()
        }
      ).pipe(
        map(response => response.comments)
      )
    );
  }

  // ADD COMMENT
  addComment(
    taskId: number,
    commentText: string
  ): Observable<TaskComment> {

    return this.handleRequest(
      this.http.post<AddCommentResponse>(
        `${this.baseUrl}/tasks/${taskId}/comments`,
        {
          comment_text: commentText
        },
        {
          headers: this.getAuthHeaders()
        }
      ).pipe(
        map(response => {

          if (!response.success || !response.comment) {
            throw new Error('Invalid comment response from server');
          }

          return response.comment;
        })
      )
    );
  }

  // EDIT COMMENT
  editComment(
    commentId: number,
    commentText: string
  ): Observable<ApiMessageResponse> {

    return this.handleRequest(
      this.http.put<ApiMessageResponse>(
        `${this.baseUrl}/comments/${commentId}`,
        {
          comment_text: commentText
        },
        {
          headers: this.getAuthHeaders()
        }
      )
    );
  }

  // DELETE COMMENT
  deleteComment(
    commentId: number
  ): Observable<ApiMessageResponse> {

    return this.handleRequest(
      this.http.delete<ApiMessageResponse>(
        `${this.baseUrl}/comments/${commentId}`,
        {
          headers: this.getAuthHeaders()
        }
      )
    );
  }
}