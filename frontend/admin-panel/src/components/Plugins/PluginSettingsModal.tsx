import { useState, useEffect } from 'react';
import { Plugin, PluginSettings, PluginConfigSchema } from '../../types';
import { usePluginSettings } from '../../hooks/usePlugins';

interface PluginSettingsModalProps {
  plugin: Plugin;
  onClose: () => void;
}

export const PluginSettingsModal = ({ plugin, onClose }: PluginSettingsModalProps) => {
  const { settings, isLoading, updateSettings, isUpdating } = usePluginSettings(plugin.id);
  const [formData, setFormData] = useState<PluginSettings>({});

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleChange = (key: string, value: string | number | boolean) => {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(
      { id: plugin.id, settings: formData },
      {
        onSuccess: () => {
          onClose();
        },
      }
    );
  };

  const renderField = (key: string, schema: PluginConfigSchema) => {
    const value = formData[key] ?? schema.default ?? '';

    switch (schema.type) {
      case 'string':
        return (
          <input
            type="text"
            value={String(value)}
            onChange={(e) => handleChange(key, e.target.value)}
            className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent"
            placeholder={schema.placeholder}
          />
        );

      case 'number':
        return (
          <input
            type="number"
            value={Number(value)}
            onChange={(e) => handleChange(key, parseFloat(e.target.value))}
            className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent"
            placeholder={schema.placeholder}
          />
        );

      case 'boolean':
        return (
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={Boolean(value)}
              onChange={(e) => handleChange(key, e.target.checked)}
              className="w-4 h-4 text-theme-primary border-theme-border rounded focus:ring-theme-primary"
            />
            <span className="ml-2 text-sm text-theme-text-muted">{schema.label || key}</span>
          </label>
        );

      case 'select':
        return (
          <select
            value={String(value)}
            onChange={(e) => handleChange(key, e.target.value)}
            className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent"
          >
            {schema.options?.map((option: string) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        );

      case 'textarea':
        return (
          <textarea
            value={String(value)}
            onChange={(e) => handleChange(key, e.target.value)}
            rows={4}
            className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent"
            placeholder={schema.placeholder}
          />
        );

      default:
        return (
          <input
            type="text"
            value={String(value)}
            onChange={(e) => handleChange(key, e.target.value)}
            className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent"
          />
        );
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-theme-surface rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-theme-border">
          <div>
            <h2 className="text-xl font-semibold text-theme-text">{plugin.name} Settings</h2>
            <p className="text-sm text-theme-text-muted mt-1">Configure plugin options</p>
          </div>
          <button
            onClick={onClose}
            className="text-theme-text-muted hover:text-theme-text-muted transition-colors"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-theme-text-muted">Loading settings...</div>
              </div>
            ) : plugin.config_schema ? (
              Object.entries(plugin.config_schema).map(([key, schema]) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-theme-text-muted mb-2">
                    {schema.label || key}
                    {schema.required && <span className="text-theme-error ml-1">*</span>}
                  </label>
                  {schema.description && (
                    <p className="text-sm text-theme-text-muted mb-2">{schema.description}</p>
                  )}
                  {renderField(key, schema)}
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-theme-text-muted">
                This plugin has no configurable settings
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 p-6 border-t border-theme-border bg-theme-background-alt">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-theme-text-muted hover:text-theme-text transition-colors"
              disabled={isUpdating}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdating || !plugin.config_schema}
              className="px-4 py-2 bg-theme-primary text-theme-on-primary rounded-lg hover:bg-theme-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUpdating ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
