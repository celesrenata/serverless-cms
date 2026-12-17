import type { ThemeListItem } from '../types/theme';

interface ThemeCardProps {
  theme: ThemeListItem;
  onActivate: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onExport: (theme: ThemeListItem) => void;
  isActivating?: boolean;
  isDuplicating?: boolean;
  isDeleting?: boolean;
}

export function ThemeCard({
  theme,
  onActivate,
  onDuplicate,
  onDelete,
  onExport,
  isActivating,
  isDuplicating,
  isDeleting,
}: ThemeCardProps) {
  const canDelete = !theme.builtin && !theme.is_active;

  return (
    <div
      className={`relative bg-theme-surface rounded-lg border-2 shadow-sm overflow-hidden transition-all ${
        theme.is_active
          ? 'border-theme-primary ring-2 ring-theme-primary'
          : 'border-theme-border hover:border-theme-border'
      }`}
    >
      {/* Color swatches preview */}
      <div className="flex h-16">
        <div
          className="flex-1"
          style={{ backgroundColor: `rgb(${theme.preview_colors.background})` }}
        />
        <div
          className="flex-1"
          style={{ backgroundColor: `rgb(${theme.preview_colors.surface})` }}
        />
        <div
          className="flex-1"
          style={{ backgroundColor: `rgb(${theme.preview_colors.primary})` }}
        />
        <div
          className="flex-1"
          style={{ backgroundColor: `rgb(${theme.preview_colors.accent})` }}
        />
      </div>

      {/* Badges */}
      <div className="absolute top-2 right-2 flex gap-1">
        {theme.is_active && (
          <span className="px-2 py-0.5 text-xs font-medium bg-theme-primary/20 text-theme-primary rounded-full">
            Active
          </span>
        )}
        {theme.builtin && (
          <span className="px-2 py-0.5 text-xs font-medium bg-theme-background-alt text-theme-text-muted rounded-full">
            Built-in
          </span>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="text-sm font-semibold text-theme-text truncate">{theme.name}</h3>
        <p className="mt-1 text-xs text-theme-text-muted line-clamp-2 min-h-[2rem]">
          {theme.description || 'No description'}
        </p>

        {/* Action buttons */}
        <div className="mt-3 flex flex-wrap gap-2">
          {!theme.is_active && (
            <button
              onClick={() => onActivate(theme.id)}
              disabled={isActivating}
              className="px-2 py-1 text-xs font-medium text-theme-primary bg-theme-primary/10 rounded hover:bg-theme-primary/20 disabled:opacity-50 transition-colors"
            >
              {isActivating ? 'Activating...' : 'Activate'}
            </button>
          )}
          <button
            onClick={() => onDuplicate(theme.id)}
            disabled={isDuplicating}
            className="px-2 py-1 text-xs font-medium text-theme-accent bg-theme-accent/10 rounded hover:bg-theme-accent/20 disabled:opacity-50 transition-colors"
          >
            {isDuplicating ? 'Duplicating...' : 'Duplicate'}
          </button>
          <button
            onClick={() => onExport(theme)}
            className="px-2 py-1 text-xs font-medium text-theme-success bg-theme-success/10 rounded hover:bg-theme-success/20 transition-colors"
          >
            Export JSON
          </button>
          {canDelete && (
            <button
              onClick={() => onDelete(theme.id)}
              disabled={isDeleting}
              className="px-2 py-1 text-xs font-medium text-theme-error bg-theme-error/10 rounded hover:bg-theme-error/20 disabled:opacity-50 transition-colors"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
