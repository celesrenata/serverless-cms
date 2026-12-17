import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSiteSettings } from '../../hooks/useSiteSettings';
import { fetchSectionTree } from '../../services/sectionService';
import type { SectionTreeNode } from '../../../../shared/sections/types';

export const Header: React.FC = () => {
  const { data: settings } = useSiteSettings();
  const [sections, setSections] = useState<SectionTreeNode[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    fetchSectionTree()
      .then((data) => {
        // Safety: API may return { items: [...] } or raw array
        const tree = Array.isArray(data) ? data : ((data as unknown as { items: SectionTreeNode[] }).items || []);
        setSections(tree);
      })
      .catch(() => setSections([]));
  }, []);

  return (
    <header className="bg-white shadow-sm">
      <nav aria-label="Main navigation" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center min-h-16">
          <div className="flex-shrink-0 pr-4">
            <Link to="/" className="text-2xl font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded">
              {settings?.site_title || 'My Website'}
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-1 lg:gap-2">
            <Link
              to="/"
              className="whitespace-nowrap text-gray-700 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded px-2 lg:px-3 py-2 text-sm font-medium"
            >
              Home
            </Link>
            <Link
              to="/blog"
              className="whitespace-nowrap text-gray-700 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded px-2 lg:px-3 py-2 text-sm font-medium"
            >
              Blog
            </Link>
            {sections
              .filter((s) => s.depth === 1 || String(s.depth) === '1')
              .map((section) => (
              <Link
                key={section.id}
                to={`/blog/sections/${section.path}`}
                className="whitespace-nowrap text-gray-700 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded px-2 lg:px-3 py-2 text-sm font-medium"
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
              className="text-gray-700 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded p-2"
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
          <div className="md:hidden border-t border-gray-200 py-3 px-4 space-y-2">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-gray-700 hover:text-gray-900 hover:bg-gray-50 rounded px-3 py-2 text-base font-medium"
            >
              Home
            </Link>
            <Link
              to="/blog"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-gray-700 hover:text-gray-900 hover:bg-gray-50 rounded px-3 py-2 text-base font-medium"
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
                className="block text-gray-700 hover:text-gray-900 hover:bg-gray-50 rounded px-3 py-2 text-base font-medium"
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
