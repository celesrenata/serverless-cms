import { Plugin } from '../../types';

interface PluginCardProps {
  plugin: Plugin;
  onToggleActive: (plugin: Plugin) => void;
  onOpenSettings: (plugin: Plugin) => void;
  onDelete: (plugin: Plugin) => void;
}

export const PluginCard = ({ plugin, onToggleActive, onOpenSettings, onDelete }: PluginCardProps) => {
  const handleDelete = () => {
    if (confirm(`Are you sure you want to delete "${plugin.name}"? This action cannot be undone.`)) {
      onDelete(plugin);
    }
  };

  return (
    <div className="bg-theme-surface rounded-lg border border-theme-border p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-theme-text">{plugin.name}</h3>
          <p className="text-sm text-theme-text-muted">v{plugin.version}</p>
        </div>
        <div className="flex items-center">
          <button
            onClick={() => onToggleActive(plugin)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              plugin.active ? 'bg-theme-primary' : 'bg-theme-surface-alt'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                plugin.active ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      <p className="text-sm text-theme-text-muted mb-4 line-clamp-3">{plugin.description}</p>

      <div className="flex items-center justify-between text-sm text-theme-text-muted mb-4">
        <span>By {plugin.author}</span>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          plugin.active 
            ? 'bg-theme-success/20 text-theme-success' 
            : 'bg-theme-background-alt text-theme-text'
        }`}>
          {plugin.active ? 'Active' : 'Inactive'}
        </span>
      </div>

      {plugin.hooks && plugin.hooks.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-theme-text-muted mb-2">Hooks:</p>
          <div className="flex flex-wrap gap-1">
            {plugin.hooks.slice(0, 3).map((hook, index) => (
              <span
                key={index}
                className="px-2 py-1 bg-theme-background-alt text-theme-text-muted rounded text-xs"
              >
                {hook.hook_name}
              </span>
            ))}
            {plugin.hooks.length > 3 && (
              <span className="px-2 py-1 bg-theme-background-alt text-theme-text-muted rounded text-xs">
                +{plugin.hooks.length - 3} more
              </span>
            )}
          </div>
        </div>
      )}

      {plugin.config_schema && (
        <button
          onClick={() => onOpenSettings(plugin)}
          className="w-full px-4 py-2 text-sm text-theme-primary border border-theme-primary rounded-lg hover:bg-theme-primary/10 transition-colors"
        >
          Configure
        </button>
      )}

      <div className="mt-4 flex gap-2">
        <button
          onClick={handleDelete}
          className="flex-1 px-4 py-2 text-sm text-theme-error border border-theme-error rounded-lg hover:bg-theme-error/10 transition-colors"
        >
          Delete
        </button>
      </div>

      <div className="mt-4 pt-4 border-t border-theme-border text-xs text-theme-text-muted">
        Installed {new Date(plugin.installed_at * 1000).toLocaleDateString()}
      </div>
    </div>
  );
};
