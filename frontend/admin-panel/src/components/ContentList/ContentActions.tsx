interface ContentActionsProps {
  selectedCount: number;
  onBulkDelete: () => void;
  onBulkPublish: () => void;
  onBulkArchive: () => void;
  onBulkDraft: () => void;
}

export function ContentActions({
  selectedCount,
  onBulkDelete,
  onBulkPublish,
  onBulkArchive,
  onBulkDraft,
}: ContentActionsProps) {
  if (selectedCount === 0) {
    return null;
  }

  return (
    <div className="bg-theme-primary/10 border border-theme-primary/40 rounded-lg p-4 mb-6">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-theme-primary">
          {selectedCount} item{selectedCount !== 1 ? 's' : ''} selected
        </div>
        <div className="flex gap-2">
          <button
            onClick={onBulkPublish}
            className="px-4 py-2 text-sm font-medium text-theme-on-primary bg-theme-success rounded-md hover:bg-theme-success focus:outline-none focus:ring-2 focus:ring-theme-success"
          >
            Publish
          </button>
          <button
            onClick={onBulkDraft}
            className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-warning/20 rounded-md hover:bg-theme-warning/30 focus:outline-none focus:ring-2 focus:ring-theme-warning"
          >
            Set to Draft
          </button>
          <button
            onClick={onBulkArchive}
            className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-surface-alt rounded-md hover:bg-theme-border focus:outline-none focus:ring-2 focus:ring-theme-border"
          >
            Archive
          </button>
          <button
            onClick={onBulkDelete}
            className="px-4 py-2 text-sm font-medium text-theme-on-primary bg-theme-error rounded-md hover:bg-theme-error focus:outline-none focus:ring-2 focus:ring-theme-error"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
