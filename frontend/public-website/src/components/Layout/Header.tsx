import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSiteSettings } from '../../hooks/useSiteSettings';
import { fetchSectionTree } from '../../services/sectionService';
import type { SectionTreeNode } from '../../../../shared/sections/types';

const desktopLinkClass = (isActive: boolean) =>
  `whitespace-nowrap rounded-lg px-2 lg:px-3 py-2 text-sm font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-offset-2 focus:ring-offset-theme-background ${
    isActive
      ? 'bg-theme-primary/10 text-theme-primary'
      : 'text-theme-text-muted hover:bg-theme-surface-alt hover:text-theme-text'
  }`;

export const Header: React.FC = () => {
  const { data: settings } = useSiteSettings();
  const [sections, setSections] = useState<SectionTreeNode[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    fetchSectionTree()
      .then((data) => {
        // Safety: API may return { items: [...] } or raw array
        const tree = Array.isArray(data) ? data : ((data as unknown as { items: SectionTreeNode[] }).items || []);
        setSections(tree);
      })
      .catch(() => setSections([]));
  }, []);

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <header className="sticky top-0 z-50 border-b border-theme-border-light bg-theme-background/80 backdrop-blur-md">
      <nav aria-label="Main navigation" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center min-h-16">
          <div className="flex shrink-0 items-center gap-2.5 pr-4">
            <Link
              to="/"
              className="flex items-center gap-2.5 rounded-lg text-2xl font-bold text-theme-text focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-offset-2 focus:ring-offset-theme-background"
            >
              <span
                aria-hidden="true"
                className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-theme-primary to-theme-accent text-sm text-theme-text-inverse shadow-md shadow-theme-primary/30"
              >
                ✦
              </span>
              {settings?.site_title || 'My Website'}
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-1 lg:gap-2">
            <Link to="/" className={desktopLinkClass(isActive('/'))}>
              Home
            </Link>
            <Link to="/blog" className={desktopLinkClass(isActive('/blog'))}>
              Blog
            </Link>
            {sections
              .filter((s) => s.depth === 1 || String(s.depth) === '1')
              .map((section) => (
              <Link
                key={section.id}
                to={`/blog/sections/${section.path}`}
                className={desktopLinkClass(isActive(`/blog/sections/${section.path}`))}
              >
                {section.name}
              </Link>
            ))}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              className="rounded p-2 text-theme-text-muted hover:text-theme-text focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-offset-2 focus:ring-offset-theme-background"
              aria-label="Toggle menu"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile menu panel */}
        {mobileMenuOpen && (
          <div className="md:hidden space-y-1 border-t border-theme-border-light px-4 py-3">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded px-3 py-2 text-base font-medium text-theme-text-muted hover:bg-theme-surface-alt hover:text-theme-text"
            >
              Home
            </Link>
            <Link
              to="/blog"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded px-3 py-2 text-base font-medium text-theme-text-muted hover:bg-theme-surface-alt hover:text-theme-text"
            >
              Blog
            </Link>
            {sections
              .filter((s) => s.depth === 1 || String(s.depth) === '1')
              .map((section) => (
              <Link
                key={section.id}
                to={`/blog/sections/${section.path}`}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded px-3 py-2 text-base font-medium text-theme-text-muted hover:bg-theme-surface-alt hover:text-theme-text"
              >
                {section.name}
              </Link>
            ))}
          </div>
        )}
      </nav>
    </header>
  );
};