import { useState } from 'react';
import { X } from 'lucide-react';
import { User } from '../../types';

interface UserEditModalProps {
  user: User;
  onClose: () => void;
  onUpdate: (userData: {
    name: string;
    role: string;
  }) => Promise<void>;
}

export default function UserEditModal({ user, onClose, onUpdate }: UserEditModalProps) {
  const [formData, setFormData] = useState({
    name: user.name || user.display_name || '',
    role: user.role as string
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name) {
      newErrors.name = 'Name is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      await onUpdate({
        name: formData.name,
        role: formData.role
      });
    } catch (error) {
      setErrors({ submit: error instanceof Error ? error.message : 'Failed to update user' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-theme-surface rounded-lg shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-xl font-bold">Edit User</h2>
          <button onClick={onClose} className="text-theme-text-muted hover:text-theme-text-muted">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errors.submit && (
            <div className="bg-theme-error/10 border border-theme-error/40 text-theme-error px-4 py-3 rounded">
              {errors.submit}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-1">
              Email
            </label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full px-3 py-2 border border-theme-border rounded-lg bg-theme-background-alt cursor-not-allowed"
            />
            <p className="text-sm text-theme-text-muted mt-1">Email cannot be changed</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-1">
              Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={`w-full px-3 py-2 bg-theme-surface text-theme-text border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent ${
                errors.name ? 'border-theme-error' : 'border-theme-border'
              }`}
            />
            {errors.name && (
              <p className="text-theme-error text-sm mt-1">{errors.name}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-1">
              Role *
            </label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent"
            >
              <option value="viewer">Viewer</option>
              <option value="author">Author</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-theme-border rounded-lg hover:bg-theme-background-alt"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-theme-primary text-theme-on-primary rounded-lg hover:bg-theme-primary-hover disabled:opacity-50"
            >
              {loading ? 'Updating...' : 'Update User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
