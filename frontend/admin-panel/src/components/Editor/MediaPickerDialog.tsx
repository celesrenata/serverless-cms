import { useState, useEffect, useRef, useCallback } from 'react';
import { useInfiniteMediaQuery, type MediaTypeFilter } from '../../hooks/useInfiniteMediaQuery';
import { useGalleriesQuery } from '../../hooks/useGalleriesQuery';
import { useMedia } from '../../hooks/useMedia';
import { ScrollSentinel } from './ScrollSentinel';
import type { Media } from '../../types/media';
import type { Content } from '../../types/content';

interface MediaPickerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMedia?: (media: Media) => void;
  onInsertGallery?: (directive: string) => void;
  defaultTab?: 'media' | 'galleries';
}

interface EmbedConfig {
  layout: 'grid' | 'carousel' | 'masonry';
  limit: number;
  showDescription: boolean;
  showTitle: boolean;
}

const defaultConfig: EmbedConfig = {
  layout: 'grid',
  limit: 0,
  showDescription: true,
  showTitle: true,
};

const TYPE_FILTERS: { id: MediaTypeFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'video', label: 'Videos' },
  { id: 'document', label: 'Docs' },
];

export const MediaPickerDialog: React.FC<MediaPickerDialogProps> = ({
  isOpen,
  onClose,
  onSelectMedia,
  onInsertGallery,
  defaultTab = 'media',
}) => {
  const [activeTab, setActiveTab] = useState<'media' | 'galleries'>(defaultTab);
  const [gallerySearch, setGallerySearch] = useState('');
  const [selectedGallery, setSelectedGallery] = useState<Content | null>(null);
  const [config, setConfig] = useState<EmbedConfig>(defaultConfig);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Hooks
  const {
    items: mediaItems,
    isLoading: mediaLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    search: mediaSearch,
    setSearch: setMediaSearch,
    typeFilter,
    setTypeFilter,
    error: mediaError,
    refetch: mediaRefetch,
  } = useInfiniteMediaQuery({ enabled: isOpen });

  const { upload: uploadMediaFile, isUploading } = useMedia();

  const {
    galleries,
    isLoading: galleriesLoading,
  } = useGalleriesQuery({ enabled: isOpen });

  // Filter galleries client-side
  const filteredGalleries = galleries.filter((g) =>
    g.title.toLowerCase().includes(gallerySearch.toLowerCase())
  );

  // Focus trap and escape key
  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusableElements = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey && document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        } else if (!e.shiftKey && document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    // Focus first focusable element
    requestAnimationFrame(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus();
    });

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  // Reset gallery state when dialog closes
  useEffect(() => {
    if (!isOpen) {
      setGallerySearch('');
      setSelectedGallery(null);
      setConfig(defaultConfig);
      setUploadError(null);
    }
  }, [isOpen]);

  // Tab keyboard navigation
  const handleTabKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab((prev) => (prev === 'media' ? 'galleries' : 'media'));
    }
  }, []);

  // Gallery confirm
  const handleGalleryConfirm = useCallback(() => {
    if (!selectedGallery) return;
    const directive = `::gallery[${selectedGallery.slug}]{layout=${config.layout} limit=${config.limit} showDescription=${config.showDescription} showTitle=${config.showTitle}}`;
    onInsertGallery?.(directive);
    onClose();
  }, [selectedGallery, config, onInsertGallery, onClose]);

  // Media item click
  const handleMediaSelect = useCallback((media: Media) => {
    onSelectMedia?.(media);
    onClose();
  }, [onSelectMedia, onClose]);

  // Upload from inside the picker: upload then insert the uploaded file
  const handleUploadFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadMediaFile({ file });
        // Insert the first uploaded file immediately; the rest just land in the library
        if (onSelectMedia) {
          onSelectMedia(uploaded);
          onClose();
          return;
        }
      }
      mediaRefetch();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    }
  }, [uploadMediaFile, onSelectMedia, onClose, mediaRefetch]);

  const getImageCount = (gallery: Content): number => {
    return (gallery.metadata as Record<string, unknown>)?.media
      ? ((gallery.metadata as Record<string, unknown>).media as unknown[]).length
      : 0;
  };

  const getGalleryCover = (gallery: Content): string => {
    const media = (gallery.metadata as Record<string, unknown>)?.media;
    if (Array.isArray(media) && media.length > 0) {
      const firstImage = media[0] as Record<string, unknown>;
      const thumbnails = firstImage.thumbnails as Record<string, string> | undefined;
      return thumbnails?.small || thumbnails?.medium || (firstImage.s3_url as string) || '';
    }
    return '';
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-picker-title"
    >
      <div
        ref={dialogRef}
        className="bg-theme-surface rounded-lg shadow-xl w-full max-w-5xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-theme-border">
          <h2 id="media-picker-title" className="text-xl font-semibold text-theme-text">
            Media Picker
          </h2>
          <button
            onClick={onClose}
            className="text-theme-text-muted hover:text-theme-text-muted transition-colors"
            aria-label="Close"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tab Bar */}
        <div
          className="flex border-b border-theme-border"
          role="tablist"
          aria-label="Media picker tabs"
          onKeyDown={handleTabKeyDown}
        >
          <button
            role="tab"
            id="tab-media"
            aria-selected={activeTab === 'media'}
            aria-controls="tabpanel-media"
            tabIndex={activeTab === 'media' ? 0 : -1}
            onClick={() => setActiveTab('media')}
            className={`px-6 py-3 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-inset ${
              activeTab === 'media'
                ? 'text-theme-primary border-b-2 border-theme-primary'
                : 'text-theme-text-muted hover:text-theme-text-muted'
            }`}
          >
            Media Library
          </button>
          <button
            role="tab"
            id="tab-galleries"
            aria-selected={activeTab === 'galleries'}
            aria-controls="tabpanel-galleries"
            tabIndex={activeTab === 'galleries' ? 0 : -1}
            onClick={() => setActiveTab('galleries')}
            className={`px-6 py-3 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-inset ${
              activeTab === 'galleries'
                ? 'text-theme-primary border-b-2 border-theme-primary'
                : 'text-theme-text-muted hover:text-theme-text-muted'
            }`}
          >
            Galleries
          </button>
        </div>

        {/* Media Library Tab Panel */}
        <div
          role="tabpanel"
          id="tabpanel-media"
          aria-labelledby="tab-media"
          style={{ display: activeTab === 'media' ? undefined : 'none' }}
          className="flex-1 flex flex-col overflow-hidden"
        >
          {/* Search + type filter + upload */}
          <div className="p-4 border-b border-theme-border space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Search by filename, alt text, or caption..."
                value={mediaSearch}
                onChange={(e) => setMediaSearch(e.target.value)}
                className="flex-1 px-4 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
                aria-label="Search media library"
              />
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleUploadFiles(e.target.files);
                  e.target.value = '';
                }}
                aria-label="Upload media files"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-4 py-2 text-sm font-medium bg-theme-primary text-theme-on-primary rounded-lg hover:bg-theme-primary-hover disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {isUploading ? 'Uploading…' : 'Upload'}
              </button>
            </div>
            <div className="flex gap-2" role="group" aria-label="Filter media by type">
              {TYPE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  aria-pressed={typeFilter === f.id}
                  className={`px-3 py-1.5 text-sm font-medium rounded-full transition-colors ${
                    typeFilter === f.id
                      ? 'bg-theme-primary text-theme-on-primary'
                      : 'bg-theme-background-alt text-theme-text-muted hover:bg-theme-surface-alt'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {uploadError && (
              <p className="text-sm text-theme-error" role="alert">{uploadError}</p>
            )}
          </div>

          {/* Media Grid */}
          <div
            className="flex-1 overflow-y-auto p-4"
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleUploadFiles(e.dataTransfer.files);
            }}
          >
            {mediaError ? (
              <div className="flex flex-col items-center justify-center h-full gap-4">
                <p className="text-theme-error">Failed to load media. Please try again.</p>
                <button
                  onClick={() => mediaRefetch()}
                  className="px-4 py-2 text-sm font-medium bg-theme-primary text-theme-on-primary rounded-lg hover:bg-theme-primary-hover transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : mediaLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="aspect-square rounded-lg bg-theme-surface-alt animate-pulse" />
                ))}
              </div>
            ) : mediaItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-3">
                <p className="text-theme-text-muted">
                  {mediaSearch || typeFilter !== 'all'
                    ? `No ${typeFilter !== 'all' ? typeFilter + ' ' : ''}media found${mediaSearch ? ` for "${mediaSearch}"` : ''}`
                    : 'No media found'}
                </p>
                {(mediaSearch || typeFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setMediaSearch('');
                      setTypeFilter('all');
                    }}
                    className="px-4 py-2 text-sm font-medium text-theme-primary hover:text-theme-primary"
                  >
                    Clear search & filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {mediaItems.map((media) => (
                    <MediaGridItem
                      key={media.id}
                      media={media}
                      onSelect={() => handleMediaSelect(media)}
                    />
                  ))}
                </div>
                <ScrollSentinel
                  onIntersect={fetchNextPage}
                  disabled={!hasNextPage || isFetchingNextPage}
                />
                {isFetchingNextPage && (
                  <div className="flex justify-center py-4">
                    <div className="w-6 h-6 border-2 border-theme-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </>
            )}
          </div>

          {/* ARIA live region */}
          <div aria-live="polite" className="sr-only">
            {mediaItems.length > 0 && `${mediaItems.length} media items loaded`}
          </div>
        </div>

        {/* Galleries Tab Panel */}
        <div
          role="tabpanel"
          id="tabpanel-galleries"
          aria-labelledby="tab-galleries"
          style={{ display: activeTab === 'galleries' ? undefined : 'none' }}
          className="flex-1 flex flex-col overflow-hidden"
        >
          {/* Gallery Search */}
          <div className="p-4 border-b border-theme-border">
            <input
              type="text"
              placeholder="Search galleries..."
              value={gallerySearch}
              onChange={(e) => setGallerySearch(e.target.value)}
              className="w-full px-4 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
              aria-label="Search galleries"
            />
          </div>

          {/* Gallery Grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {galleriesLoading ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-theme-text-muted">Loading galleries...</p>
              </div>
            ) : filteredGalleries.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-theme-text-muted">
                  {gallerySearch ? 'No galleries found matching your search' : 'No published galleries available'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {filteredGalleries.map((gallery) => (
                  <button
                    key={gallery.id}
                    onClick={() => setSelectedGallery(gallery)}
                    className={`group relative rounded-lg overflow-hidden border-2 transition-colors focus:outline-none focus:ring-2 focus:ring-theme-primary ${
                      selectedGallery?.id === gallery.id
                        ? 'border-theme-primary'
                        : 'border-theme-border hover:border-theme-primary/60'
                    }`}
                  >
                    <div className="aspect-square">
                      {(() => {
                        const coverUrl = gallery.featured_image || getGalleryCover(gallery);
                        return coverUrl ? (
                          <img
                            src={coverUrl}
                            alt={gallery.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-theme-background-alt">
                            <svg className="w-12 h-12 text-theme-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </div>
                        );
                      })()}
                    </div>
                    <div className="p-2 bg-theme-surface">
                      <p className="text-sm font-medium text-theme-text truncate">{gallery.title}</p>
                      <p className="text-xs text-theme-text-muted">{getImageCount(gallery)} images</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Gallery Config Panel */}
          {selectedGallery && (
            <div className="p-4 border-t border-theme-border bg-theme-background-alt">
              <h3 className="text-sm font-semibold text-theme-text-muted mb-3">
                Configure embed for: {selectedGallery.title}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-theme-text-muted mb-1">Layout</label>
                  <select
                    value={config.layout}
                    onChange={(e) => setConfig({ ...config, layout: e.target.value as EmbedConfig['layout'] })}
                    className="w-full px-2 py-1 text-sm bg-theme-surface text-theme-text border border-theme-border rounded focus:outline-none focus:ring-2 focus:ring-theme-primary"
                  >
                    <option value="grid">Grid</option>
                    <option value="carousel">Carousel</option>
                    <option value="masonry">Masonry</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-theme-text-muted mb-1">Limit (0 = all)</label>
                  <input
                    type="number"
                    min={0}
                    value={config.limit}
                    onChange={(e) => setConfig({ ...config, limit: Math.max(0, parseInt(e.target.value) || 0) })}
                    className="w-full px-2 py-1 text-sm bg-theme-surface text-theme-text border border-theme-border rounded focus:outline-none focus:ring-2 focus:ring-theme-primary"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="mpd-showDescription"
                    checked={config.showDescription}
                    onChange={(e) => setConfig({ ...config, showDescription: e.target.checked })}
                    className="rounded border-theme-border text-theme-primary focus:ring-theme-primary"
                  />
                  <label htmlFor="mpd-showDescription" className="text-xs font-medium text-theme-text-muted">
                    Show Description
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="mpd-showTitle"
                    checked={config.showTitle}
                    onChange={(e) => setConfig({ ...config, showTitle: e.target.checked })}
                    className="rounded border-theme-border text-theme-primary focus:ring-theme-primary"
                  />
                  <label htmlFor="mpd-showTitle" className="text-xs font-medium text-theme-text-muted">
                    Show Title
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-theme-border flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-lg hover:bg-theme-surface-alt transition-colors"
          >
            Cancel
          </button>
          {activeTab === 'galleries' && (
            <button
              onClick={handleGalleryConfirm}
              disabled={!selectedGallery}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                selectedGallery
                  ? 'bg-theme-primary text-theme-on-primary hover:bg-theme-primary-hover'
                  : 'bg-theme-border text-theme-text-muted cursor-not-allowed'
              }`}
            >
              Insert Gallery
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// Media Grid Item sub-component
interface MediaGridItemProps {
  media: Media;
  onSelect: () => void;
}

const MediaGridItem: React.FC<MediaGridItemProps> = ({ media, onSelect }) => {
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
      aria-label={`Select ${media.filename}`}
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
            width={media.dimensions?.width}
            height={media.dimensions?.height}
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

      {/* Hover overlay with filename */}
      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-opacity flex items-end">
        <div className="w-full p-2 text-white text-xs truncate opacity-0 group-hover:opacity-100 transition-opacity">
          {media.filename}
        </div>
      </div>
    </button>
  );
};
