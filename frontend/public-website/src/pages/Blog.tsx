import { useEffect, useState } from 'react';
import { useContentList } from '../hooks/useContent';
import { useSiteSettings } from '../hooks/useSiteSettings';
import { PostCard } from '../components/PostCard';
import { PageMeta } from '../components/PageMeta';
import { Content } from '../types';

const PAGE_SIZE = 12;

export const Blog = () => {
  const { data: settings } = useSiteSettings();
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  // Accumulated pages: "Load More" appends instead of replacing
  const [pages, setPages] = useState<Content[][]>([]);
  const [nextKey, setNextKey] = useState<string | undefined>();
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const { data: firstPage, isLoading } = useContentList({
    type: 'post',
    status: 'published',
    limit: PAGE_SIZE,
  });

  // Track the first page; reset accumulated pages when filters change
  useEffect(() => {
    if (!firstPage) return;
    setPages([firstPage.items ?? []]);
    setNextKey(firstPage.last_key ? JSON.stringify(firstPage.last_key) : undefined);
  }, [firstPage]);

  const posts = {
    items: pages.flat(),
    last_key: nextKey,
    total_count: firstPage?.total_count,
  };

  // Extract unique categories and tags from posts
  const categories: string[] = posts?.items
    ? Array.from(
        new Set(
          posts.items.flatMap((post: Content) => post.metadata?.categories || [])
        )
      )
    : [];

  const tags: string[] = posts?.items
    ? Array.from(
        new Set(posts.items.flatMap((post: Content) => post.metadata?.tags || []))
      )
    : [];

  // Filter posts based on selected category and tag
  const filteredPosts = posts?.items.filter((post: Content) => {
    const matchesCategory =
      !selectedCategory ||
      post.metadata?.categories?.includes(selectedCategory);
    const matchesTag =
      !selectedTag || post.metadata?.tags?.includes(selectedTag);
    return matchesCategory && matchesTag;
  });

  const handleLoadMore = async () => {
    if (!nextKey || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const { api } = await import('../services/api');
      const nextPage = await api.listContent({
        type: 'post',
        status: 'published',
        limit: PAGE_SIZE,
        last_key: nextKey,
      });
      setPages((prev) => [...prev, nextPage.items ?? []]);
      setNextKey(nextPage.last_key ? JSON.stringify(nextPage.last_key) : undefined);
    } catch (err) {
      console.error('Failed to load more posts:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Blog"
        description={`Read the latest blog posts from ${settings?.site_title || 'Celestium'}`}
        canonical="/blog"
      />

      <div className="bg-theme-background min-h-screen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-4xl font-bold text-theme-text mb-2">Blog</h1>
          <p className="text-theme-text-muted mb-8">
            Technical writing on architecture, automation, and everything in
            between.
          </p>

          {/* Filters — pill buttons instead of native selects */}
          <div className="mb-8 flex flex-wrap items-center gap-2" role="group" aria-label="Filter posts">
            {categories.length > 0 && (
              <>
                <span className="mr-1 text-sm font-medium text-theme-text-muted">
                  Category
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('')}
                  aria-pressed={selectedCategory === ''}
                  className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-offset-2 focus:ring-offset-theme-background ${
                    selectedCategory === ''
                      ? 'border-theme-primary bg-theme-primary text-theme-text-inverse'
                      : 'border-theme-border bg-theme-surface text-theme-text-muted hover:border-theme-primary hover:text-theme-primary'
                  }`}
                >
                  All
                </button>
                {categories.map((category: string) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    aria-pressed={selectedCategory === category}
                    className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-offset-2 focus:ring-offset-theme-background ${
                      selectedCategory === category
                        ? 'border-theme-primary bg-theme-primary text-theme-text-inverse'
                        : 'border-theme-border bg-theme-surface text-theme-text-muted hover:border-theme-primary hover:text-theme-primary'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </>
            )}

            {tags.length > 0 && (
              <>
                <span className="mx-1 h-5 w-px bg-theme-border" aria-hidden="true" />
                <span className="mr-1 text-sm font-medium text-theme-text-muted">
                  Tag
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTag('')}
                  aria-pressed={selectedTag === ''}
                  className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-offset-2 focus:ring-offset-theme-background ${
                    selectedTag === ''
                      ? 'border-theme-primary bg-theme-primary text-theme-text-inverse'
                      : 'border-theme-border bg-theme-surface text-theme-text-muted hover:border-theme-primary hover:text-theme-primary'
                  }`}
                >
                  All
                </button>
                {tags.map((tag: string) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    aria-pressed={selectedTag === tag}
                    className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-theme-primary focus:ring-offset-2 focus:ring-offset-theme-background ${
                      selectedTag === tag
                        ? 'border-theme-primary bg-theme-primary text-theme-text-inverse'
                        : 'border-theme-border bg-theme-surface text-theme-text-muted hover:border-theme-primary hover:text-theme-primary'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </>
            )}

            {/* Clear Filters */}
            {(selectedCategory || selectedTag) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('');
                  setSelectedTag('');
                }}
                className="ml-1 text-sm font-medium text-theme-primary hover:text-theme-primary-hover"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* Posts Grid */}
          {isLoading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-theme-primary"></div>
            </div>
          ) : filteredPosts && filteredPosts.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredPosts.map((post: Content) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>

              {/* Pagination */}
              {posts?.last_key && (
                <div className="text-center mt-12">
                  <button
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                    className="bg-theme-primary text-theme-text-inverse px-8 py-3 rounded-lg font-semibold hover:bg-theme-primary-hover transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoadingMore ? 'Loading…' : 'Load More Posts'}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12">
              <p className="text-theme-text-muted text-lg">No posts found.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
