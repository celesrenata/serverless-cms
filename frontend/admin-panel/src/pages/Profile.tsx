import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { User } from '../types';

export const Profile = () => {
  const [profile, setProfile] = useState<User | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    bio: '',
    avatar_url: '',
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const data = await api.getCurrentUser();
      setProfile(data);
      setFormData({
        name: data.name || '',
        bio: data.bio || '',
        avatar_url: data.avatar_url || '',
      });
    } catch (err) {
      setError('Failed to load profile');
      console.error('Error fetching profile:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError('');
    setSuccess('');

    try {
      const data = await api.updateCurrentUser(formData);
      setProfile(data);
      setSuccess('Profile updated successfully');
      setIsEditing(false);
    } catch (err) {
      setError('Failed to update profile');
      console.error('Error updating profile:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (profile) {
      setFormData({
        name: profile.name || '',
        bio: profile.bio || '',
        avatar_url: profile.avatar_url || '',
      });
    }
    setIsEditing(false);
    setError('');
  };

  if (!profile) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-theme-primary"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-theme-text">Profile</h1>
        <p className="text-theme-text-muted mt-2">Manage your account information</p>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-theme-error/10 border border-theme-error/40 text-theme-error rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 p-4 bg-theme-success/10 border border-theme-success/40 text-theme-success rounded-lg">
          {success}
        </div>
      )}

      <div className="bg-theme-surface rounded-lg shadow-sm border border-theme-border">
        <div className="p-6 border-b border-theme-border">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-theme-text">
              Personal Information
            </h2>
            {!isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 bg-theme-primary text-theme-on-primary rounded-lg hover:bg-theme-primary-hover transition"
              >
                Edit Profile
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Email (read-only) */}
          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-2">
              Email
            </label>
            <input
              type="email"
              value={profile.email}
              disabled
              className="w-full px-4 py-2 border border-theme-border rounded-lg bg-theme-background-alt text-theme-text-muted cursor-not-allowed"
            />
            <p className="text-sm text-theme-text-muted mt-1">
              Email cannot be changed
            </p>
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-2">
              Display Name
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              disabled={!isEditing}
              className="w-full px-4 py-2 border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent disabled:bg-theme-background-alt disabled:text-theme-text-muted"
              placeholder="Your display name"
            />
          </div>

          {/* Bio */}
          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-2">
              Bio
            </label>
            <textarea
              value={formData.bio}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              disabled={!isEditing}
              rows={4}
              className="w-full px-4 py-2 border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent disabled:bg-theme-background-alt disabled:text-theme-text-muted"
              placeholder="Tell us about yourself"
            />
          </div>

          {/* Avatar URL */}
          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-2">
              Avatar URL
            </label>
            <input
              type="url"
              value={formData.avatar_url}
              onChange={(e) => setFormData({ ...formData, avatar_url: e.target.value })}
              disabled={!isEditing}
              className="w-full px-4 py-2 border border-theme-border rounded-lg focus:ring-2 focus:ring-theme-primary focus:border-transparent disabled:bg-theme-background-alt disabled:text-theme-text-muted"
              placeholder="https://example.com/avatar.jpg"
            />
          </div>

          {/* Role (read-only) */}
          <div>
            <label className="block text-sm font-medium text-theme-text-muted mb-2">
              Role
            </label>
            <input
              type="text"
              value={profile.role}
              disabled
              className="w-full px-4 py-2 border border-theme-border rounded-lg bg-theme-background-alt text-theme-text-muted cursor-not-allowed capitalize"
            />
          </div>

          {/* Account Info */}
          <div className="pt-4 border-t border-theme-border">
            <h3 className="text-sm font-medium text-theme-text-muted mb-3">
              Account Information
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-theme-text-muted">Member since:</span>
                <p className="text-theme-text mt-1">
                  {new Date(profile.created_at * 1000).toLocaleDateString()}
                </p>
              </div>
              <div>
                <span className="text-theme-text-muted">Last login:</span>
                <p className="text-theme-text mt-1">
                  {new Date(profile.last_login * 1000).toLocaleDateString()}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          {isEditing && (
            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2 bg-theme-primary text-theme-on-primary rounded-lg hover:bg-theme-primary-hover transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={isSaving}
                className="px-6 py-2 bg-theme-surface-alt text-theme-text-muted rounded-lg hover:bg-theme-border transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
