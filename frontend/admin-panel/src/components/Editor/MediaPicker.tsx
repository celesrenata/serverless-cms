import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { Media } from '../../types/media';

interface MediaPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (media: Media) => void;
}

export const MediaPicker: React.FC<MediaPickerProps> = ({ isOpen, onClose, onSelect }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const { data: mediaList, isLoading } = useQuery({
    queryKey: ['media', 'list'],
    queryFn: () => api.listMedia({}),
    enabled: isOpen,
  });

  // Filter media by search term
  const filteredMedia = mediaList?.items.filter((media) =>
    media.filename.toLowerCase().includes(searchTerm.toLowerCase()) ||
    media.metadata?.alt_text?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-theme-surface rounded-lg shadow-xl w-full max-w-4xl max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-theme-border">
          <h2 className="text-xl font-semibold text-theme-text">Select Media</h2>
          <button
            onClick={onClose}
            className="text-theme-text-muted hover:text-theme-text-muted transition-colors"
            title="Close"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-theme-border">
          <input
            type="text"
            placeholder="Search media..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
          />
        </div>

        {/* Media Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-theme-text-muted">Loading media...</div>
            </div>
          ) : filteredMedia.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-theme-text-muted">
                {searchTerm ? 'No media found matching your search' : 'No media available'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filteredMedia.map((media) => (
                <MediaItem
                  key={media.id}
                  media={media}
                  onSelect={() => {
                    onSelect(media);
                    onClose();
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-theme-border flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-lg hover:bg-theme-surface-alt transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

interface MediaItemProps {
  media: Media;
  onSelect: () => void;
}

const MediaItem: React.FC<MediaItemProps> = ({ media, onSelect }) => {
  const thumbnailUrl = media.thumbnails?.small || media.s3_url;
  const isImage = media.mime_type.startsWith('image/');
  const [loaded, setLoaded] = useState(false);
  // Hold the skeleton for a minimum time so the effect is perceptible even
  // for cached images (skeleton stays until BOTH loaded AND min time elapsed).
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinTimeElapsed(true), 400);
    return () => clearTimeout(t);
  }, []);
  // Cached images can finish loading before React attaches onLoad, so check
  // on mount whether the image is already decoded.
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) setLoaded(true);
  }, [thumbnailUrl]);

  return (
    <button
      onClick={onSelect}
      className="group relative aspect-square rounded-lg overflow-hidden border-2 border-theme-border hover:border-theme-primary transition-colors focus:outline-none focus:ring-2 focus:ring-theme-primary"
    >
      {isImage ? (
        <div className="relative w-full h-full">
          {!(loaded && minTimeElapsed) && (
            <div className="absolute inset-0 animate-pulse bg-theme-background-alt" />
          )}
          <img
            ref={imgRef}
            src={thumbnailUrl}
            alt={media.metadata?.alt_text || media.filename}
            loading="lazy"
            decoding="async"
            onLoad={() => setLoaded(true)}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              loaded && minTimeElapsed ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-theme-background-alt">
          <svg className="w-12 h-12 text-theme-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        </div>
      )}
      
      {/* Overlay with filename */}
      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-opacity flex items-end">
        <div className="w-full p-2 text-white text-xs truncate opacity-0 group-hover:opacity-100 transition-opacity">
          {media.filename}
        </div>
      </div>
    </button>
  );
};
