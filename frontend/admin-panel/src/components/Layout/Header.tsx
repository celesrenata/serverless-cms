import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuthContext';
import { useTheme } from '../../theme/ThemeProvider';
import { BUILTIN_THEMES } from '../../theme/builtinThemes';

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { user, logout } = useAuth();
  const { activeTheme, setTheme, tokens } = useTheme();
  const [showMenu, setShowMenu] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setShowThemeMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <header className="bg-theme-surface border-b border-theme-border h-16 flex items-center justify-between px-4 md:px-6 sticky top-0 z-10">
      <div className="flex items-center">
        <button
          className="lg:hidden mr-4 text-theme-text-muted hover:text-theme-text"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      <div className="flex items-center space-x-3">
        {/* Theme picker — same engine as the public website */}
        <div className="relative" ref={themeMenuRef}>
          <button
            onClick={() => setShowThemeMenu(!showThemeMenu)}
            className="flex items-center space-x-2 hover:bg-theme-background-alt rounded-lg px-3 py-2 transition-colors"
            aria-label="Change theme"
            aria-expanded={showThemeMenu}
          >
            <span
              className="w-4 h-4 rounded-full border border-theme-border"
              style={{ background: `rgb(${tokens.colors.primary})` }}
            />
            <span className="text-sm text-theme-text-muted hidden md:inline">
              {tokens.name}
            </span>
            <svg className="w-4 h-4 text-theme-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showThemeMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-theme-surface rounded-lg shadow-lg border border-theme-border py-1 z-50">
              <div className="px-4 py-2 text-xs font-semibold text-theme-text-muted uppercase tracking-wide">
                Theme
              </div>
              {BUILTIN_THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTheme(t.id);
                    setShowThemeMenu(false);
                  }}
                  className={`flex items-center space-x-3 w-full text-left px-4 py-2 text-sm hover:bg-theme-background-alt transition-colors ${
                    activeTheme === t.id ? 'text-theme-primary font-medium' : 'text-theme-text'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-theme-border flex-shrink-0"
                    style={{ background: `rgb(${t.colors.primary})` }}
                  />
                  <span className="truncate">{t.name}</span>
                  {activeTheme === t.id && (
                    <svg className="w-4 h-4 ml-auto flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="flex items-center space-x-3 hover:bg-theme-background-alt rounded-lg px-3 py-2 transition-colors"
            aria-label="Account menu"
            aria-expanded={showMenu}
          >
            <div className="w-8 h-8 bg-theme-primary rounded-full flex items-center justify-center text-theme-on-primary font-semibold">
              {user?.display_name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="text-left hidden md:block">
              <div className="text-sm font-medium text-theme-text">{user?.display_name}</div>
              <div className="text-xs text-theme-text-muted">{user?.role}</div>
            </div>
            <svg className="w-4 h-4 text-theme-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showMenu && (
            <div className="absolute right-0 mt-2 w-48 bg-theme-surface rounded-lg shadow-lg border border-theme-border py-1 z-50">
              <a
                href="/profile"
                className="block px-4 py-2 text-sm text-theme-text hover:bg-theme-background-alt"
              >
                Profile
              </a>
              <button
                onClick={() => {
                  logout();
                  setShowMenu(false);
                }}
                className="block w-full text-left px-4 py-2 text-sm text-theme-error hover:bg-theme-background-alt"
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}