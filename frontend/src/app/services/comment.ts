
export interface TaskComment {
  id?: number;
  task_id: number;
  author_name: string;
  comment_text: string;
  created_at?: string;
  updated_at?: string;
  clientTempId?: string;
}