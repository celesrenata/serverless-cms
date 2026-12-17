import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { Content } from '../types';
import { useAuth } from '../hooks/useAuthContext';

export function Dashboard() {
  const { isAuthenticated } = useAuth();

  // Fetch content stats (small limit, we just need the counts from API)
  const { data: contentStats } = useQuery({
    queryKey: ['content', 'stats'],
    queryFn: () => api.listContent({ limit: 1 }),
    enabled: isAuthenticated,
  });

  const { data: mediaStats } = useQuery({
    queryKey: ['media', 'stats'],
    queryFn: () => api.listMedia({ limit: 1 }),
    enabled: isAuthenticated,
  });

  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.listUsers(),
    enabled: isAuthenticated,
  });

  // Fetch recent content
  const { data: recentContent } = useQuery({
    queryKey: ['content', 'recent'],
    queryFn: () => api.listContent({ limit: 5 }),
    enabled: isAuthenticated,
  });

  const stats = [
    {
      label: 'Total Content',
      value: contentStats?.total_count ?? 0,
      icon: '📝',
      color: 'bg-theme-primary',
    },
    {
      label: 'Media Files',
      value: mediaStats?.total_count ?? 0,
      icon: '🖼️',
      color: 'bg-theme-success',
    },
    {
      label: 'Users',
      value: users?.length || 0,
      icon: '👥',
      color: 'bg-theme-accent',
    },
    {
      label: 'Published',
      value: contentStats?.published_count ?? 0,
      icon: '✅',
      color: 'bg-theme-warning',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-theme-text">Dashboard</h1>
        <div className="flex space-x-3">
          <Link to="/content/new" className="btn-primary">
            New Content
          </Link>
          <Link to="/media" className="btn-secondary">
            Upload Media
          </Link>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <div key={stat.label} className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-theme-text-muted mb-1">{stat.label}</p>
                <p className="text-3xl font-bold text-theme-text">{stat.value}</p>
              </div>
              <div className={`w-12 h-12 ${stat.color} rounded-lg flex items-center justify-center text-2xl`}>
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="card">
        <h2 className="text-xl font-bold text-theme-text mb-4">Recent Content</h2>
        {recentContent?.items.length ? (
          <div className="space-y-3">
            {recentContent.items.map((content: Content) => (
              <div
                key={content.id}
                className="flex items-center justify-between p-3 hover:bg-theme-background-alt rounded-lg transition-colors"
              >
                <div className="flex-1">
                  <Link
                    to={`/content/${content.id}`}
                    className="font-medium text-theme-text hover:text-theme-primary"
                  >
                    {content.title}
                  </Link>
                  <div className="flex items-center space-x-3 mt-1 text-sm text-theme-text-muted">
                    <span className="capitalize">{content.type}</span>
                    <span>•</span>
                    <span className={`
                      px-2 py-0.5 rounded text-xs font-medium
                      ${content.status === 'published' ? 'bg-theme-success/20 text-theme-success' : ''}
                      ${content.status === 'draft' ? 'bg-theme-background-alt text-theme-text' : ''}
                      ${content.status === 'archived' ? 'bg-theme-error/20 text-theme-error' : ''}
                    `}>
                      {content.status}
                    </span>
                    <span>•</span>
                    <span>{new Date(content.updated_at * 1000).toLocaleDateString()}</span>
                  </div>
                </div>
                <Link
                  to={`/content/edit/${content.id}`}
                  className="text-theme-primary hover:text-theme-primary text-sm font-medium"
                >
                  Edit
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-theme-text-muted text-center py-8">No content yet. Create your first post!</p>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link to="/content/new" className="card hover:shadow-md transition-shadow">
          <div className="text-center">
            <div className="text-4xl mb-3">📝</div>
            <h3 className="font-semibold text-theme-text mb-1">Create Content</h3>
            <p className="text-sm text-theme-text-muted">Write a new post or page</p>
          </div>
        </Link>

        <Link to="/media" className="card hover:shadow-md transition-shadow">
          <div className="text-center">
            <div className="text-4xl mb-3">🖼️</div>
            <h3 className="font-semibold text-theme-text mb-1">Upload Media</h3>
            <p className="text-sm text-theme-text-muted">Add images and files</p>
          </div>
        </Link>

        <Link to="/settings" className="card hover:shadow-md transition-shadow">
          <div className="text-center">
            <div className="text-4xl mb-3">⚙️</div>
            <h3 className="font-semibold text-theme-text mb-1">Settings</h3>
            <p className="text-sm text-theme-text-muted">Configure your site</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
