import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { Content } from '../../types/content';

interface AlbumPickerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (directive: string) => void;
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

export const AlbumPickerDialog: React.FC<AlbumPickerDialogProps> = ({ isOpen, onClose, onConfirm }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAlbum, setSelectedAlbum] = useState<Content | null>(null);
  const [config, setConfig] = useState<EmbedConfig>(defaultConfig);

  const { data: albumsData, isLoading } = useQuery({
    queryKey: ['content', 'gallery-albums'],
    queryFn: () => api.listContent({ type: 'gallery', status: 'published' }),
    enabled: isOpen,
  });

  // Filter albums by search query
  const filteredAlbums = albumsData?.items.filter((album) =>
    album.title.toLowerCase().includes(searchQuery.toLowerCase())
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

  // Reset state when dialog closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setSelectedAlbum(null);
      setConfig(defaultConfig);
    }
  }, [isOpen]);

  const handleConfirm = () => {
    if (!selectedAlbum) return;
    const directive = `::gallery[${selectedAlbum.slug}]{layout=${config.layout} limit=${config.limit} showDescription=${config.showDescription} showTitle=${config.showTitle}}`;
    onConfirm(directive);
  };

  const getImageCount = (album: Content): number => {
    return (album.metadata as Record<string, unknown>)?.media
      ? ((album.metadata as Record<string, unknown>).media as unknown[]).length
      : 0;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-theme-surface rounded-lg shadow-xl w-full max-w-4xl max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-theme-border">
          <h2 className="text-xl font-semibold text-theme-text">Select Album</h2>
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
            placeholder="Search albums..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
          />
        </div>

        {/* Album Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-theme-text-muted">Loading albums...</div>
            </div>
          ) : filteredAlbums.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-theme-text-muted">
                {searchQuery ? 'No albums found matching your search' : 'No published albums available'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filteredAlbums.map((album) => (
                <button
                  key={album.id}
                  onClick={() => setSelectedAlbum(album)}
                  className={`group relative rounded-lg overflow-hidden border-2 transition-colors focus:outline-none focus:ring-2 focus:ring-theme-primary ${
                    selectedAlbum?.id === album.id
                      ? 'border-theme-primary'
                      : 'border-theme-border hover:border-theme-primary/60'
                  }`}
                >
                  <div className="aspect-square">
                    {album.featured_image ? (
                      <img
                        src={album.featured_image}
                        alt={album.title}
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
                    )}
                  </div>
                  <div className="p-2 bg-theme-surface">
                    <p className="text-sm font-medium text-theme-text truncate">{album.title}</p>
                    <p className="text-xs text-theme-text-muted">{getImageCount(album)} images</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Configuration Panel */}
        {selectedAlbum && (
          <div className="p-4 border-t border-theme-border bg-theme-background-alt">
            <h3 className="text-sm font-semibold text-theme-text-muted mb-3">
              Configure embed for: {selectedAlbum.title}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {/* Layout */}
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

              {/* Limit */}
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

              {/* Show Description */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="showDescription"
                  checked={config.showDescription}
                  onChange={(e) => setConfig({ ...config, showDescription: e.target.checked })}
                  className="rounded border-theme-border text-theme-primary focus:ring-theme-primary"
                />
                <label htmlFor="showDescription" className="text-xs font-medium text-theme-text-muted">
                  Show Description
                </label>
              </div>

              {/* Show Title */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="showTitle"
                  checked={config.showTitle}
                  onChange={(e) => setConfig({ ...config, showTitle: e.target.checked })}
                  className="rounded border-theme-border text-theme-primary focus:ring-theme-primary"
                />
                <label htmlFor="showTitle" className="text-xs font-medium text-theme-text-muted">
                  Show Title
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="p-4 border-t border-theme-border flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-lg hover:bg-theme-surface-alt transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selectedAlbum}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              selectedAlbum
                ? 'bg-theme-primary text-theme-on-primary hover:bg-theme-primary-hover'
                : 'bg-theme-border text-theme-text-muted cursor-not-allowed'
            }`}
          >
            Insert Gallery
          </button>
        </div>
      </div>
    </div>
  );
};
