import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { TaskComment } from '../models/task-comment.model';

@Injectable({
  providedIn: 'root'
})
export class CommentService {
  private apiUrl = 'http://localhost:3000/api/tasks';

  constructor(private http: HttpClient) {}

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  getCommentsByTaskId(taskId: number | string): Observable<TaskComment[] | { data: TaskComment[] }> {
    return this.http.get<TaskComment[] | { data: TaskComment[] }>(
      `${this.apiUrl}/${taskId}/comments`,
      { headers: this.getAuthHeaders() }
    );
  }
}
