import { useState } from 'react';
import { X } from 'lucide-react';

interface UserCreateModalProps {
  onClose: () => void;
  onCreate: (userData: {
    email: string;
    name: string;
    role: string;
    password: string;
  }) => Promise<void>;
}

export default function UserCreateModal({ onClose, onCreate }: UserCreateModalProps) {
  const [formData, setFormData] = useState({
    email: '',
    name: '',
    role: 'viewer',
    password: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!formData.name) {
      newErrors.name = 'Name is required';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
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
      await onCreate({
        email: formData.email,
        name: formData.name,
        role: formData.role,
        password: formData.password
      });
    } catch (error) {
      setErrors({ submit: error instanceof Error ? error.message : 'Failed to create user' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-theme-surface rounded-lg shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-xl font-bold">Create New User</h2>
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
              Email *
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className={`w-full px-3 py-2 bg-theme-surface text-theme-text border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent ${
                errors.email ? 'border-theme-error' : 'border-theme-border'
              }`}
            />
            {errors.email && (
              <p className="text-theme-error text-sm mt-1">{errors.email}</p>
            )}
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

          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-1">
              Password *
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className={`w-full px-3 py-2 bg-theme-surface text-theme-text border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent ${
                errors.password ? 'border-theme-error' : 'border-theme-border'
              }`}
            />
            {errors.password && (
              <p className="text-theme-error text-sm mt-1">{errors.password}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-1">
              Confirm Password *
            </label>
            <input
              type="password"
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              className={`w-full px-3 py-2 bg-theme-surface text-theme-text border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent ${
                errors.confirmPassword ? 'border-theme-error' : 'border-theme-border'
              }`}
            />
            {errors.confirmPassword && (
              <p className="text-theme-error text-sm mt-1">{errors.confirmPassword}</p>
            )}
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
              {loading ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
