import { useMemo } from 'react';
import { Content } from '../../types/content';
import { useSections } from '../../hooks/useSections';
import type { SectionTreeNode } from '../../../../shared/sections/types';

interface ContentTableProps {
  content: Content[];
  selectedIds: string[];
  onSelectAll: (selected: boolean) => void;
  onSelectItem: (id: string, selected: boolean) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ContentTable({
  content,
  selectedIds,
  onSelectAll,
  onSelectItem,
  onEdit,
  onDelete,
}: ContentTableProps) {
  const allSelected = content.length > 0 && selectedIds.length === content.length;

  const { data: sections = [] } = useSections();

  // Build a flat map of section id -> section name
  const sectionMap = useMemo(() => {
    const map: Record<string, string> = {};
    const flatten = (nodes: SectionTreeNode[]) => {
      for (const node of nodes) {
        map[node.id] = node.name;
        if (node.children?.length) flatten(node.children);
      }
    };
    flatten(sections);
    return map;
  }, [sections]);

  const formatDate = (timestamp?: number) => {
    if (!timestamp) return 'N/A';
    return new Date(timestamp * 1000).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'published':
        return 'bg-theme-success/20 text-theme-success';
      case 'draft':
        return 'bg-theme-warning/20 text-theme-warning';
      case 'archived':
        return 'bg-theme-background-alt text-theme-text';
      default:
        return 'bg-theme-background-alt text-theme-text';
    }
  };

  return (
    <div className="bg-theme-surface rounded-lg shadow overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-theme-border">
          <thead className="bg-theme-background-alt">
            <tr>
              <th className="px-6 py-3 text-left">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => onSelectAll(e.target.checked)}
                  className="rounded border-theme-border text-theme-primary focus:ring-theme-primary"
                />
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
                Title
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
                Type
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
                Section
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
                Author
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-theme-text-muted uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-theme-text-muted uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-theme-surface divide-y divide-theme-border">
            {content.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-theme-text-muted">
                  No content found
                </td>
              </tr>
            ) : (
              content.map((item) => (
                <tr key={item.id} className="hover:bg-theme-background-alt">
                  <td className="px-6 py-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={(e) => onSelectItem(item.id, e.target.checked)}
                      className="rounded border-theme-border text-theme-primary focus:ring-theme-primary"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-theme-text">{item.title}</div>
                    <div className="text-sm text-theme-text-muted">{item.slug}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-theme-text capitalize">{item.type}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-theme-text-muted">
                      {item.section_id ? (sectionMap[item.section_id] || '—') : '—'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeClass(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-theme-text-muted">
                    {item.author_name || item.author}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-theme-text-muted">
                    {formatDate(item.published_at || item.updated_at)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => onEdit(item.id)}
                      className="text-theme-primary hover:text-theme-primary mr-4"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(item.id)}
                      className="text-theme-error hover:text-theme-error"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
