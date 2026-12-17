import { ContentType, ContentStatus } from '../../types/content';

interface ContentFiltersProps {
  filters: {
    type?: ContentType;
    status?: ContentStatus;
    author?: string;
    search?: string;
  };
  onFilterChange: (filters: {
    type?: ContentType;
    status?: ContentStatus;
    author?: string;
    search?: string;
  }) => void;
}

export function ContentFilters({ filters, onFilterChange }: ContentFiltersProps) {
  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onFilterChange({ ...filters, type: (e.target.value || undefined) as ContentType | undefined });
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onFilterChange({ ...filters, status: (e.target.value || undefined) as ContentStatus | undefined });
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFilterChange({ ...filters, search: e.target.value || undefined });
  };

  const handleClearFilters = () => {
    onFilterChange({});
  };

  return (
    <div className="bg-theme-surface p-4 rounded-lg shadow mb-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label htmlFor="search" className="block text-sm font-medium text-theme-text-muted mb-1">
            Search
          </label>
          <input
            type="text"
            id="search"
            value={filters.search || ''}
            onChange={handleSearchChange}
            placeholder="Search by title..."
            className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-md focus:outline-none focus:ring-2 focus:ring-theme-primary"
          />
        </div>

        <div>
          <label htmlFor="type" className="block text-sm font-medium text-theme-text-muted mb-1">
            Type
          </label>
          <select
            id="type"
            value={filters.type || ''}
            onChange={handleTypeChange}
            className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-md focus:outline-none focus:ring-2 focus:ring-theme-primary"
          >
            <option value="">All Types</option>
            <option value="post">Post</option>
            <option value="page">Page</option>
            <option value="gallery">Gallery</option>
            <option value="project">Project</option>
          </select>
        </div>

        <div>
          <label htmlFor="status" className="block text-sm font-medium text-theme-text-muted mb-1">
            Status
          </label>
          <select
            id="status"
            value={filters.status || ''}
            onChange={handleStatusChange}
            className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-md focus:outline-none focus:ring-2 focus:ring-theme-primary"
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            onClick={handleClearFilters}
            className="w-full px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-md hover:bg-theme-surface-alt focus:outline-none focus:ring-2 focus:ring-theme-border"
          >
            Clear Filters
          </button>
        </div>
      </div>
    </div>
  );
}
