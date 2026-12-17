import { NavLink } from 'react-router-dom';

export function Sidebar() {
  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: '📊' },
    { to: '/content', label: 'Content', icon: '📝' },
    { to: '/sections', label: 'Sections', icon: '📂' },
    { to: '/media', label: 'Media', icon: '🖼️' },
    { to: '/users', label: 'Users', icon: '👥' },
    { to: '/comments', label: 'Comments', icon: '💬' },
    { to: '/settings', label: 'Settings', icon: '⚙️' },
    { to: '/backup', label: 'Backup', icon: '💾' },
    { to: '/appearance', label: 'Appearance', icon: '🎨' },
    { to: '/plugins', label: 'Plugins', icon: '🔌' },
  ];

  return (
    <aside className="w-64 bg-theme-background-alt text-theme-text min-h-screen fixed left-0 top-0 border-r border-theme-border">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-theme-text">
          <span className="text-theme-primary">CMS</span> Admin
        </h1>
      </div>

      <nav className="mt-6">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center px-6 py-3 text-theme-text-muted hover:bg-theme-surface hover:text-theme-text transition-colors ${
                isActive
                  ? 'bg-theme-surface text-theme-text border-l-4 border-theme-primary'
                  : ''
              }`
            }
          >
            <span className="mr-3 text-xl">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}