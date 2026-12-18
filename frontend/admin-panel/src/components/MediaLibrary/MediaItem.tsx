import { useState, useEffect, useRef, useCallback } from 'react';
import { Media } from '../../types/media';

interface MediaItemProps {
  media: Media;
  onSelect?: (media: Media) => void;
  onEdit?: (media: Media) => void;
  onDelete?: (media: Media) => void;
  isSelected?: boolean;
}

export const MediaItem: React.FC<MediaItemProps> = ({
  media,
  onSelect,
  onEdit,
  onDelete,
  isSelected = false,
}) => {
  const isImage = media.mime_type.startsWith('image/');
  const thumbnailUrl = media.thumbnails?.medium || media.s3_url;
  const fileSize = Number(media.size) > 0 ? (Number(media.size) / 1024).toFixed(0) + ' KB' : '';
  // Track per-thumbnail load state so we can show a pulsing skeleton until
  // the (lazily-loaded) image decodes, then fade it in — same deferred-load
  // feel as the public site's gallery skeletons.
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  // Hold the skeleton for a minimum time so the effect is perceptible even
  // when the image is served instantly from cache (otherwise the skeleton
  // flashes for <1 frame and the user sees "no change"). The skeleton stays
  // visible for at least MIN_SKELETON_MS regardless of load speed; the image
  // fades in underneath once it's loaded and the minimum has elapsed.
  const MIN_SKELETON_MS = 400;
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinTimeElapsed(true), MIN_SKELETON_MS);
    return () => clearTimeout(t);
  }, []);
  // Show skeleton until BOTH the image has loaded AND the minimum time passed.
  const showSkeleton = isImage && !failed && !(loaded && minTimeElapsed);

  // Cached images can finish loading before React attaches the onLoad handler,
  // so onLoad never fires and the thumbnail would stay stuck on the skeleton.
  // Mark loaded on mount (and on src change) if the image is already decoded.
  const imgRef = useRef<HTMLImageElement>(null);
  const markLoadedIfReady = useCallback(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);
  useEffect(() => {
    markLoadedIfReady();
  }, [thumbnailUrl, markLoadedIfReady]);

  return (
    <div
      className={`relative group rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
        isSelected ? 'border-theme-primary shadow-lg' : 'border-theme-border hover:border-theme-border'
      }`}
      onClick={() => onSelect?.(media)}
    >
      {/* Media Preview */}
      <div className="relative aspect-square bg-theme-background-alt flex items-center justify-center">
        {isImage ? (
          <>
            {/* Pulsing skeleton placeholder until the lazy image decodes */}
            {showSkeleton && (
              <div className="absolute inset-0 animate-pulse bg-theme-background-alt" />
            )}
            <img
              ref={imgRef}
              src={thumbnailUrl}
              alt={media.metadata?.alt_text || media.filename}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={`w-full h-full object-cover transition-opacity duration-300 ${
                loaded && minTimeElapsed ? 'opacity-100' : 'opacity-0'
              }`}
            />
            {/* Broken-image fallback */}
            {failed && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-theme-text-muted">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-xs mt-1">Failed to load</span>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-theme-text-muted">
            <svg
              className="w-16 h-16"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
              />
            </svg>
            <span className="text-xs mt-2">{media.mime_type.split('/')[1].toUpperCase()}</span>
          </div>
        )}
      </div>

      {/* Media Info */}
      <div className="p-3 bg-theme-surface">
        <p className="text-sm font-medium text-theme-text truncate" title={media.filename}>
          {media.filename}
        </p>
        <p className="text-xs text-theme-text-muted mt-1">
          {fileSize || media.mime_type.split('/')[1]?.toUpperCase() || ''}
          {fileSize && media.dimensions && ' • '}
          {media.dimensions && `${media.dimensions.width}×${media.dimensions.height}`}
        </p>
      </div>

      {/* Action Buttons (shown on hover) */}
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(media);
            }}
            className="p-2 bg-theme-surface rounded-full shadow-lg hover:bg-theme-background-alt transition-colors"
            title="Edit metadata"
          >
            <svg
              className="w-4 h-4 text-theme-text-muted"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (confirm(`Delete ${media.filename}?`)) {
                onDelete(media);
              }
            }}
            className="p-2 bg-theme-surface rounded-full shadow-lg hover:bg-theme-error/10 transition-colors"
            title="Delete"
          >
            <svg
              className="w-4 h-4 text-theme-error"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        )}
      </div>

      {/* Selection Indicator */}
      {isSelected && (
        <div className="absolute top-2 left-2">
          <div className="w-6 h-6 bg-theme-primary rounded-full flex items-center justify-center">
            <svg
              className="w-4 h-4 text-theme-on-primary"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
};
