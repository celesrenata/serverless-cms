import React from 'react';
import type { Comment as CommentType } from '../hooks/useComments';

interface CommentProps {
  comment: CommentType;
  onReply?: (commentId: string) => void;
  depth?: number;
}

/** Deterministic accent color per author so avatars vary without config. */
const avatarTones = [
  'bg-theme-primary',
  'bg-theme-accent',
  'bg-sky-600',
  'bg-violet-600',
  'bg-emerald-600',
  'bg-rose-600',
];

const toneFor = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return avatarTones[hash % avatarTones.length];
};

export const Comment: React.FC<CommentProps> = ({ comment, onReply, depth = 0 }) => {
  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const initials = comment.author_name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div
      className="comment"
      style={{ marginLeft: depth > 0 ? '2rem' : '0' }}
    >
      <div className="comment-header">
        <span
          aria-hidden="true"
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${toneFor(comment.author_name)}`}
        >
          {initials || '?'}
        </span>
        <strong className="comment-author">{comment.author_name}</strong>
        <span className="comment-date">{formatDate(comment.created_at)}</span>
      </div>
      <div className="comment-text">
        {comment.comment_text}
      </div>
      {onReply && depth < 3 && (
        <button
          className="comment-reply-btn"
          onClick={() => onReply(comment.id)}
        >
          Reply
        </button>
      )}
    </div>
  );
};