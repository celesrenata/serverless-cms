import { useState } from 'react';
import { usePlugins } from '../hooks/usePlugins';
import { Plugin } from '../types';
import { PluginCard } from '../components/Plugins/PluginCard';
import { PluginUpload } from '../components/Plugins/PluginUpload';
import { PluginSettingsModal } from '../components/Plugins/PluginSettingsModal';

export const Plugins = () => {
  const { plugins, isLoading, error, activatePlugin, deactivatePlugin, deletePlugin } = usePlugins();
  const [selectedPlugin, setSelectedPlugin] = useState<Plugin | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const handleToggleActive = (plugin: Plugin) => {
    if (plugin.active) {
      deactivatePlugin(plugin.id);
    } else {
      activatePlugin(plugin.id);
    }
  };

  const handleDelete = (plugin: Plugin) => {
    deletePlugin(plugin.id);
  };

  const handleOpenSettings = (plugin: Plugin) => {
    setSelectedPlugin(plugin);
  };

  const handleCloseSettings = () => {
    setSelectedPlugin(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-theme-text-muted">Loading plugins...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-theme-error/10 border border-theme-error/40 rounded-lg p-4">
        <p className="text-theme-error">Error loading plugins: {(error as Error).message}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-theme-text">Plugins</h1>
          <p className="mt-1 text-sm text-theme-text-muted">
            Extend your CMS functionality with plugins
          </p>
        </div>
        <button
          onClick={() => setShowUpload(true)}
          className="px-4 py-2 bg-theme-primary text-theme-on-primary rounded-lg hover:bg-theme-primary-hover transition-colors"
        >
          Install Plugin
        </button>
      </div>

      {plugins.length === 0 ? (
        <div className="bg-theme-surface rounded-lg border border-theme-border p-12 text-center">
          <div className="text-theme-text-muted mb-4">
            <svg
              className="mx-auto h-12 w-12"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
              />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-theme-text mb-2">No plugins installed</h3>
          <p className="text-theme-text-muted mb-4">
            Get started by installing your first plugin
          </p>
          <button
            onClick={() => setShowUpload(true)}
            className="px-4 py-2 bg-theme-primary text-theme-on-primary rounded-lg hover:bg-theme-primary-hover transition-colors"
          >
            Install Plugin
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plugins.map((plugin) => (
            <PluginCard
              key={plugin.id}
              plugin={plugin}
              onToggleActive={handleToggleActive}
              onOpenSettings={handleOpenSettings}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {showUpload && (
        <PluginUpload onClose={() => setShowUpload(false)} />
      )}

      {selectedPlugin && (
        <PluginSettingsModal
          plugin={selectedPlugin}
          onClose={handleCloseSettings}
        />
      )}
    </div>
  );
};
