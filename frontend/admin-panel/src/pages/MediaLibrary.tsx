import { useState, useMemo, useEffect } from 'react';
import { useMediaList, useMedia } from '../hooks/useMedia';
import { MediaUpload } from '../components/MediaLibrary/MediaUpload';
import { MediaItem } from '../components/MediaLibrary/MediaItem';
import { MediaModal } from '../components/MediaLibrary/MediaModal';
import { Media } from '../types/media';

export const MediaLibrary: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [selectedMedia, setSelectedMedia] = useState<Media | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<Media | null>(null);

  // 300ms debounce so we don't hit the API on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Server-side search + type filter: the backend filters and paginates,
  // so results are correct across the whole library (not just loaded pages).
  const { data, isLoading, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useMediaList({ search: debouncedSearch, type: filterType });
  const { delete: deleteMedia } = useMedia();

  // Flatten all pages into one array
  const allMedia = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap(page => page.items);
  }, [data?.pages]);

  const handleEdit = (media: Media) => {
    setSelectedMedia(media);
    setIsModalOpen(true);
  };

  const handlePreview = (media: Media) => {
    setPreviewMedia(media);
  };

  const handleDelete = async (media: Media) => {
    try {
      await deleteMedia(media.id);
      refetch();
    } catch (error) {
      console.error('Failed to delete media:', error);
      alert(`Failed to delete ${media.filename}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleUploadComplete = () => {
    refetch();
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedMedia(null);
  };

  const handleModalSave = () => {
    refetch();
  };

  // Get real total count from API response
  const totalCount = useMemo(() => {
    if (!data?.pages?.length) return 0;
    return data.pages[0].total_count ?? allMedia.length;
  }, [data?.pages, allMedia.length]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-theme-text">Media Library</h1>
          <p className="text-theme-text-muted mt-1">
            Manage your images, videos, and documents
          </p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="px-4 py-2 bg-theme-primary text-theme-on-primary rounded-md hover:bg-theme-primary-hover transition-colors flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
          {showUpload ? 'Hide Upload' : 'Upload Media'}
        </button>
      </div>

      {/* Statistics */}
      <div className="bg-theme-surface rounded-lg shadow p-4 flex items-center justify-between">
        <div>
          <span className="text-2xl font-bold text-theme-text">{totalCount}</span>
          <span className="text-theme-text-muted ml-2">files in library</span>
        </div>
        <div className="text-sm text-theme-text-muted">
          Showing {allMedia.length} of {totalCount}
        </div>
      </div>

      {/* Upload Section */}
      {showUpload && (
        <div className="bg-theme-surface rounded-lg shadow p-6">
          <MediaUpload onUploadComplete={handleUploadComplete} />
        </div>
      )}

      {/* Search and Filter */}
      <div className="bg-theme-surface rounded-lg shadow p-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <input
                type="text"
                placeholder="Search by filename, alt text, or caption..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-md focus:outline-none focus:ring-2 focus:ring-theme-primary"
              />
              <svg
                className="absolute left-3 top-2.5 w-5 h-5 text-theme-text-muted"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div>

          {/* Filter */}
          <div className="flex gap-2">
            <button
              onClick={() => setFilterType('all')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filterType === 'all'
                  ? 'bg-theme-primary text-theme-on-primary'
                  : 'bg-theme-background-alt text-theme-text-muted hover:bg-theme-surface-alt'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterType('image')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filterType === 'image'
                  ? 'bg-theme-primary text-theme-on-primary'
                  : 'bg-theme-background-alt text-theme-text-muted hover:bg-theme-surface-alt'
              }`}
            >
              Images
            </button>
            <button
              onClick={() => setFilterType('video')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filterType === 'video'
                  ? 'bg-theme-primary text-theme-on-primary'
                  : 'bg-theme-background-alt text-theme-text-muted hover:bg-theme-surface-alt'
              }`}
            >
              Videos
            </button>
            <button
              onClick={() => setFilterType('document')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filterType === 'document'
                  ? 'bg-theme-primary text-theme-on-primary'
                  : 'bg-theme-background-alt text-theme-text-muted hover:bg-theme-surface-alt'
              }`}
            >
              Documents
            </button>
          </div>
        </div>
      </div>

      {/* Media Grid */}
      <div className="bg-theme-surface rounded-lg shadow p-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-theme-primary mx-auto"></div>
              <p className="text-theme-text-muted mt-4">Loading media...</p>
            </div>
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <svg
              className="w-12 h-12 text-theme-error mx-auto mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-theme-text font-medium">Failed to load media</p>
            <p className="text-theme-text-muted mt-1">Please try again later</p>
          </div>
        ) : allMedia.length === 0 ? (
          <div className="text-center py-12">
            <svg
              className="w-12 h-12 text-theme-text-muted mx-auto mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <p className="text-theme-text font-medium">No media found</p>
            <p className="text-theme-text-muted mt-1">
              {searchQuery || filterType !== 'all'
                ? 'Try adjusting your search or filters'
                : 'Upload your first media file to get started'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {allMedia.map((media: Media) => (
              <MediaItem
                key={media.id}
                media={media}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onSelect={handlePreview}
              />
            ))}
          </div>
        )}

        {hasNextPage && (
          <div className="text-center mt-6">
            <button
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="px-6 py-2 bg-theme-primary text-theme-on-primary rounded-md hover:bg-theme-primary-hover disabled:opacity-50 transition-colors"
            >
              {isFetchingNextPage ? 'Loading...' : 'Load More'}
            </button>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {selectedMedia && (
        <MediaModal
          media={selectedMedia}
          isOpen={isModalOpen}
          onClose={handleModalClose}
          onSave={handleModalSave}
        />
      )}

      {/* Preview Modal */}
      {previewMedia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75 p-4"
          onClick={() => setPreviewMedia(null)}
        >
          <div className="relative max-w-7xl max-h-full">
            <button
              onClick={() => setPreviewMedia(null)}
              className="absolute top-4 right-4 p-2 bg-theme-surface rounded-full shadow-lg hover:bg-theme-background-alt transition-colors z-10"
              title="Close"
            >
              <svg
                className="w-6 h-6 text-theme-text-muted"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
            <img
              src={previewMedia.s3_url}
              alt={previewMedia.metadata?.alt_text || previewMedia.filename}
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="absolute bottom-4 left-4 right-4 bg-theme-surface bg-opacity-90 rounded-lg p-4">
              <p className="font-medium text-theme-text">{previewMedia.filename}</p>
              <p className="text-sm text-theme-text-muted mt-1">
                {Number(previewMedia.size) > 0 && `${(Number(previewMedia.size) / 1024).toFixed(0)} KB`}
                {Number(previewMedia.size) > 0 && previewMedia.dimensions && ' • '}
                {previewMedia.dimensions && `${previewMedia.dimensions.width}×${previewMedia.dimensions.height}`}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
