import { useEffect } from 'react';
import useComments from '../../hooks/useComments';
import CommentActions from './CommentActions';

function formatDistanceToNow(date: Date, options?: { addSuffix?: boolean }): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  
  if (seconds < 60) return options?.addSuffix ? 'just now' : 'now';
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    return options?.addSuffix ? `${minutes} minute${minutes > 1 ? 's' : ''} ago` : `${minutes} minute${minutes > 1 ? 's' : ''}`;
  }
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    return options?.addSuffix ? `${hours} hour${hours > 1 ? 's' : ''} ago` : `${hours} hour${hours > 1 ? 's' : ''}`;
  }
  const days = Math.floor(seconds / 86400);
  return options?.addSuffix ? `${days} day${days > 1 ? 's' : ''} ago` : `${days} day${days > 1 ? 's' : ''}`;
}

interface CommentTableProps {
  statusFilter: 'all' | 'pending' | 'approved' | 'rejected' | 'spam';
}

export default function CommentTable({ statusFilter }: CommentTableProps) {
  const { comments, loading, error, fetchComments, updateStatus, deleteComment } = useComments();

  useEffect(() => {
    fetchComments(statusFilter === 'all' ? undefined : statusFilter);
  }, [statusFilter, fetchComments]);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-theme-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-theme-error/10 border border-theme-error/40 rounded-lg p-4 text-theme-error">
        Error loading comments: {error}
      </div>
    );
  }

  if (comments.length === 0) {
    return (
      <div className="text-center py-12 text-theme-text-muted">
        No comments found
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-theme-border">
        <thead className="bg-theme-background-alt">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
              Author
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
              Comment
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
              Content
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
              Status
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
              Date
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="bg-theme-surface divide-y divide-theme-border">
          {comments.map((comment) => (
            <tr key={comment.id}>
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm font-medium text-theme-text">{comment.author_name}</div>
              </td>
              <td className="px-6 py-4">
                <div className="text-sm text-theme-text max-w-md truncate">
                  {comment.comment_text}
                </div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm text-theme-text-muted">{comment.content_id}</div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span
                  className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                    comment.status === 'approved'
                      ? 'bg-theme-success/20 text-theme-success'
                      : comment.status === 'pending'
                      ? 'bg-theme-warning/20 text-theme-warning'
                      : comment.status === 'spam'
                      ? 'bg-theme-error/20 text-theme-error'
                      : 'bg-theme-background-alt text-theme-text'
                  }`}
                >
                  {comment.status}
                </span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-theme-text-muted">
                {formatDistanceToNow(new Date(comment.created_at * 1000), { addSuffix: true })}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                <CommentActions
                  comment={comment}
                  onUpdateStatus={updateStatus}
                  onDelete={deleteComment}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
