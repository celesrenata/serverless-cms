import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Content } from '../types';
import { extractFirstImageFromContent } from '../utils/contentUtils';

interface PostCardProps {
  post: Content;
}

export const PostCard = ({ post }: PostCardProps) => {
  const coverImage = post.featured_image || extractFirstImageFromContent(post.content) || '';
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <article className="overflow-hidden rounded-xl border border-theme-border-light bg-theme-surface shadow-sm transition-all duration-150 hover:-translate-y-1 hover:border-theme-primary/30 hover:shadow-lg hover:shadow-theme-text/10">
      {coverImage && !imageFailed && (
        <Link to={`/blog/${post.slug}`}>
          <img
            src={coverImage}
            alt={post.title}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="h-48 w-full object-cover transition-opacity duration-150 hover:opacity-90"
          />
        </Link>
      )}
      <div className="p-6">
        {post.metadata?.categories && post.metadata.categories.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {post.metadata.categories.map((category) => (
              <span
                key={category}
                className="rounded-full bg-theme-primary/10 px-2.5 py-1 text-xs font-medium text-theme-primary"
              >
                {category}
              </span>
            ))}
          </div>
        )}
        <Link to={`/blog/${post.slug}`}>
          <h2 className="mb-2 text-2xl font-bold text-theme-text transition-colors duration-150 hover:text-theme-primary">
            {post.title}
          </h2>
        </Link>
        <p className="mb-4 line-clamp-3 text-theme-text-muted">{post.excerpt}</p>
        <div className="flex items-center justify-between text-sm text-theme-text-muted">
          <span>By {post.author_name || 'Unknown Author'}</span>
          {post.published_at && (
            <time dateTime={new Date(post.published_at * 1000).toISOString()}>
              {new Date(post.published_at * 1000).toLocaleDateString()}
            </time>
          )}
        </div>
        {post.metadata?.tags && post.metadata.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {post.metadata.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-theme-border-light px-2 py-0.5 text-xs text-theme-text-muted"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
};

export default PostCard;