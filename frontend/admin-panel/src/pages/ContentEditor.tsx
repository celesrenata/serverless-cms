import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useContent } from '../hooks/useContent';
import { useSections } from '../hooks/useSections';
import { RichTextEditor } from '../components/Editor/RichTextEditor';
import { MarkdownEditor } from '../components/MarkdownEditor';
import { MediaPickerDialog } from '../components/Editor/MediaPickerDialog';
import { ContentType, ContentStatus, ContentFormat, ContentCreate, ContentUpdate } from '../types/content';
import { Media } from '../types/media';
import { Editor } from '@tiptap/react';
import { renderMarkdownToHtml } from '../../../shared/markdown';
import type { SectionTreeNode } from '../../../shared/sections/types';

export const ContentEditor: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = !!id;

  const { content, isLoading, create, update, isCreating, isUpdating } = useContent(id);
  const { data: sectionsTree = [], isLoading: isSectionsLoading } = useSections();

  console.log('ContentEditor - id:', id, 'content:', content, 'isLoading:', isLoading);

  // Form state
  const [type, setType] = useState<ContentType>('post');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [contentBody, setContentBody] = useState('');
  const [status, setStatus] = useState<ContentStatus>('draft');
  const [featuredImage, setFeaturedImage] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [scheduledAt, setScheduledAt] = useState<string>('');
  const [tagInput, setTagInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('');
  const [sectionId, setSectionId] = useState<string>('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [contentFormat, setContentFormat] = useState<ContentFormat>('html');
  const [showModeWarning, setShowModeWarning] = useState(false);

  // UI state
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  const [mediaPickerMode, setMediaPickerMode] = useState<'featured' | 'content'>('content');
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Flatten section tree for the dropdown selector
  const flattenedSections = useMemo(() => {
    const result: { id: string; name: string; depth: number }[] = [];
    const flatten = (nodes: SectionTreeNode[]) => {
      for (const node of nodes) {
        result.push({ id: node.id, name: node.name, depth: node.depth });
        if (node.children && node.children.length > 0) {
          flatten(node.children);
        }
      }
    };
    flatten(sectionsTree);
    return result;
  }, [sectionsTree]);

  // Load content data in edit mode
  useEffect(() => {
    if (content) {
      console.log('Loading content into editor:', content);
      setType(content.type);
      setTitle(content.title);
      setSlug(content.slug);
      setExcerpt(content.excerpt || '');
      setContentBody(content.content);
      setStatus(content.status);
      setFeaturedImage(content.featured_image || '');
      setSeoTitle(content.metadata?.seo_title || '');
      setSeoDescription(content.metadata?.seo_description || '');
      setTags(content.metadata?.tags || []);
      setCategories(content.metadata?.categories || []);
      setSectionId(content.section_id || '');
      if (content.content_markdown) {
        setContentMarkdown(content.content_markdown);
      }
      if (content.content_format) {
        setContentFormat(content.content_format as ContentFormat);
      }
      if (content.scheduled_at) {
        setScheduledAt(new Date(content.scheduled_at * 1000).toISOString().slice(0, 16));
      }
    }
  }, [content]);

  // Auto-generate slug from title
  useEffect(() => {
    if (!isEditMode && title && !slug) {
      const generatedSlug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      setSlug(generatedSlug);
    }
  }, [title, slug, isEditMode]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = 'Title is required';
    }

    if (!slug.trim()) {
      newErrors.slug = 'Slug is required';
    }

    if (!contentBody.trim() && !(contentFormat === 'markdown' && contentMarkdown.trim())) {
      newErrors.content = 'Content is required';
    }

    if (seoTitle && seoTitle.length > 60) {
      newErrors.seoTitle = 'SEO title must be 60 characters or less';
    }

    if (seoDescription && seoDescription.length > 160) {
      newErrors.seoDescription = 'SEO description must be 160 characters or less';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleModeSwitch = (newMode: ContentFormat) => {
    if (newMode === contentFormat) return;

    if (newMode === 'markdown') {
      // Switching from WYSIWYG to markdown
      if (!contentMarkdown && contentBody.trim()) {
        setShowModeWarning(true);
        return;
      }
      setContentFormat('markdown');
    } else {
      // Switching from markdown to WYSIWYG
      if (contentMarkdown.trim()) {
        const result = renderMarkdownToHtml(contentMarkdown);
        setContentBody(result.html);
      }
      setContentFormat('html');
    }
  };

  const confirmModeSwitch = () => {
    setShowModeWarning(false);
    setContentFormat('markdown');
  };

  const cancelModeSwitch = () => {
    setShowModeWarning(false);
  };

  const handleSave = async (saveStatus?: ContentStatus) => {
    if (!validateForm()) {
      return;
    }

    // In edit mode, if content hasn't loaded yet, prevent saving
    if (isEditMode && !content) {
      alert('Please wait for content to load before saving.');
      return;
    }

    const finalStatus = saveStatus || status;
    const scheduledTimestamp = scheduledAt ? Math.floor(new Date(scheduledAt).getTime() / 1000) : 0;

    const data: ContentCreate | ContentUpdate = {
      type,
      title,
      slug,
      excerpt,
      content: contentBody,
      status: finalStatus,
      featured_image: featuredImage || undefined,
      metadata: {
        seo_title: seoTitle || undefined,
        seo_description: seoDescription || undefined,
        tags: tags.length > 0 ? tags : undefined,
        categories: categories.length > 0 ? categories : undefined,
      },
      section_id: sectionId || '',
      content_format: contentFormat,
      content_markdown: contentFormat === 'markdown' ? contentMarkdown : undefined,
      // Only include scheduled_at if status is draft and a time is set
      scheduled_at: finalStatus === 'draft' && scheduledTimestamp > 0 ? scheduledTimestamp : 0,
    };

    // When in markdown mode, render the HTML for the content field
    if (contentFormat === 'markdown' && contentMarkdown.trim()) {
      const rendered = renderMarkdownToHtml(contentMarkdown);
      data.content = rendered.html;
    }

    try {
      if (isEditMode && id) {
        await update({ id, data });
        alert('Content updated successfully!');
      } else {
        const newContent = await create(data as ContentCreate);
        alert('Content created successfully!');
        navigate(`/content/edit/${newContent.id}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Error saving content: ${errorMessage}`);
    }
  };

  const handleMediaSelect = (media: Media) => {
    if (mediaPickerMode === 'featured') {
      setFeaturedImage(media.s3_url);
    } else if (mediaPickerMode === 'content' && editor) {
      editor.chain().focus().setImage({ src: media.s3_url }).run();
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setTags(tags.filter(t => t !== tag));
  };

  const handleAddCategory = () => {
    if (categoryInput.trim() && !categories.includes(categoryInput.trim())) {
      setCategories([...categories, categoryInput.trim()]);
      setCategoryInput('');
    }
  };

  const handleRemoveCategory = (category: string) => {
    setCategories(categories.filter(c => c !== category));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-theme-text-muted">Loading...</div>
      </div>
    );
  }

  if (isPreviewMode) {
    return (
      <div className="min-h-screen bg-theme-background-alt">
        <div className="bg-theme-surface border-b border-theme-border px-6 py-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold">Preview Mode</h1>
          <button
            onClick={() => setIsPreviewMode(false)}
            className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-lg hover:bg-theme-surface-alt"
          >
            Exit Preview
          </button>
        </div>
        <div className="max-w-4xl mx-auto px-4 py-8">
          <article>
            {featuredImage && (
              <img
                src={featuredImage}
                alt={title}
                className="w-full rounded-lg mb-8"
              />
            )}
            <header className="mb-8">
              <h1 className="text-4xl font-bold mb-4">{title}</h1>
              {excerpt && <p className="text-xl text-theme-text-muted">{excerpt}</p>}
              <div className="flex gap-2 mt-4">
                {tags.map(tag => (
                  <span key={tag} className="px-3 py-1 bg-theme-surface-alt rounded text-sm">
                    {tag}
                  </span>
                ))}
              </div>
            </header>
            <div
              className="prose prose-lg max-w-none"
              dangerouslySetInnerHTML={{ __html: contentBody }}
            />
          </article>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-theme-background-alt">
      {/* Header */}
      <div className="bg-theme-surface border-b border-theme-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-theme-text">
              {isEditMode ? 'Edit Content' : 'Create New Content'}
            </h1>
            <p className="text-sm text-theme-text-muted mt-1">
              {isEditMode ? `Editing: ${content?.title}` : 'Fill in the details below'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/content')}
              className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-lg hover:bg-theme-surface-alt"
            >
              Cancel
            </button>
            <button
              onClick={() => setIsPreviewMode(true)}
              className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-lg hover:bg-theme-surface-alt"
            >
              Preview
            </button>
            <button
              onClick={() => handleSave('draft')}
              disabled={isCreating || isUpdating}
              className="px-4 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-lg hover:bg-theme-surface-alt disabled:opacity-50"
            >
              Save Draft
            </button>
            <button
              onClick={() => handleSave('published')}
              disabled={isCreating || isUpdating}
              className="px-4 py-2 text-sm font-medium text-theme-on-primary bg-theme-primary rounded-lg hover:bg-theme-primary-hover disabled:opacity-50"
            >
              {isCreating || isUpdating ? 'Saving...' : 'Publish'}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content Area */}
          <div className="lg:col-span-2 space-y-6">
            {/* Type Selector */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <label className="block text-sm font-medium text-theme-text-muted mb-2">
                Content Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ContentType)}
                className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
              >
                <option value="post">Post</option>
                <option value="page">Page</option>
                <option value="gallery">Gallery</option>
                <option value="project">Project</option>
              </select>
            </div>

            {/* Title */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <label className="block text-sm font-medium text-theme-text-muted mb-2">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter title..."
                className={`w-full px-3 py-2 bg-theme-surface text-theme-text border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary ${
                  errors.title ? 'border-theme-error' : 'border-theme-border'
                }`}
              />
              {errors.title && (
                <p className="text-theme-error text-sm mt-1">{errors.title}</p>
              )}
            </div>

            {/* Slug */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <label className="block text-sm font-medium text-theme-text-muted mb-2">
                Slug *
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="url-friendly-slug"
                className={`w-full px-3 py-2 bg-theme-surface text-theme-text border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary ${
                  errors.slug ? 'border-theme-error' : 'border-theme-border'
                }`}
              />
              {errors.slug && (
                <p className="text-theme-error text-sm mt-1">{errors.slug}</p>
              )}
              <p className="text-xs text-theme-text-muted mt-1">
                URL: /content/{slug || 'your-slug'}
              </p>
            </div>

            {/* Excerpt */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <label className="block text-sm font-medium text-theme-text-muted mb-2">
                Excerpt
              </label>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Brief summary..."
                rows={3}
                className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
              />
            </div>

            {/* Content Editor */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <label className="block text-sm font-medium text-theme-text-muted mb-2">
                Content *
              </label>

              {/* Mode Toggle */}
              <div className="flex gap-1 mb-4 p-1 bg-theme-background-alt rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('html')}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    contentFormat === 'html'
                      ? 'bg-theme-surface text-theme-text shadow-sm'
                      : 'text-theme-text-muted hover:text-theme-text'
                  }`}
                >
                  WYSIWYG
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('markdown')}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    contentFormat === 'markdown'
                      ? 'bg-theme-surface text-theme-text shadow-sm'
                      : 'text-theme-text-muted hover:text-theme-text'
                  }`}
                >
                  Markdown
                </button>
              </div>

              {/* Mode Switch Warning */}
              {showModeWarning && (
                <div className="mb-4 p-4 bg-theme-warning/10 border border-theme-warning/40 rounded-lg">
                  <p className="text-sm text-theme-warning mb-3">
                    Switching to markdown mode. Any rich text formatting may not convert perfectly.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={confirmModeSwitch}
                      className="px-3 py-1.5 text-sm font-medium text-theme-on-primary bg-theme-warning rounded-md hover:bg-theme-warning"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={cancelModeSwitch}
                      className="px-3 py-1.5 text-sm font-medium text-theme-text-muted bg-theme-surface border border-theme-border rounded-md hover:bg-theme-background-alt"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Editor Area */}
              {contentFormat === 'html' ? (
                <RichTextEditor
                  content={contentBody}
                  onChange={setContentBody}
                  onMediaInsert={() => {
                    setMediaPickerMode('content');
                    setIsMediaPickerOpen(true);
                  }}
                  onEditorReady={setEditor}
                />
              ) : (
                <MarkdownEditor
                  value={contentMarkdown}
                  onChange={setContentMarkdown}
                />
              )}
              {errors.content && (
                <p className="text-theme-error text-sm mt-1">{errors.content}</p>
              )}
            </div>

            {/* SEO Metadata */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-medium text-theme-text mb-4">SEO Metadata</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-theme-text-muted mb-2">
                    SEO Title ({seoTitle.length}/60)
                  </label>
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="Leave empty to use content title"
                    maxLength={60}
                    className={`w-full px-3 py-2 bg-theme-surface text-theme-text border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary ${
                      errors.seoTitle ? 'border-theme-error' : 'border-theme-border'
                    }`}
                  />
                  {errors.seoTitle && (
                    <p className="text-theme-error text-sm mt-1">{errors.seoTitle}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-theme-text-muted mb-2">
                    SEO Description ({seoDescription.length}/160)
                  </label>
                  <textarea
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder="Leave empty to use excerpt"
                    rows={3}
                    maxLength={160}
                    className={`w-full px-3 py-2 bg-theme-surface text-theme-text border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary ${
                      errors.seoDescription ? 'border-theme-error' : 'border-theme-border'
                    }`}
                  />
                  {errors.seoDescription && (
                    <p className="text-theme-error text-sm mt-1">{errors.seoDescription}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Status */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-medium text-theme-text mb-4">Status</h3>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ContentStatus)}
                className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            {/* Section */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-medium text-theme-text mb-4">Section</h3>
              <select
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                disabled={isSectionsLoading}
                className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
              >
                <option value="">None</option>
                {flattenedSections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {'\u00A0'.repeat((section.depth - 1) * 2)}{section.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-theme-text-muted mt-1">
                Assign this content to a blog section
              </p>
            </div>

            {/* Scheduled Publishing */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-medium text-theme-text mb-4">
                Scheduled Publishing
              </h3>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
              />
              <p className="text-xs text-theme-text-muted mt-2">
                Leave empty for immediate publishing
              </p>
            </div>

            {/* Featured Image */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-medium text-theme-text mb-4">
                Featured Image
              </h3>
              {featuredImage ? (
                <div className="space-y-2">
                  <img
                    src={featuredImage}
                    alt="Featured"
                    className="w-full rounded-lg"
                  />
                  <button
                    onClick={() => setFeaturedImage('')}
                    className="w-full px-3 py-2 text-sm font-medium text-theme-error bg-theme-error/10 rounded-lg hover:bg-theme-error/20"
                  >
                    Remove Image
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setMediaPickerMode('featured');
                    setIsMediaPickerOpen(true);
                  }}
                  className="w-full px-3 py-2 text-sm font-medium text-theme-text-muted bg-theme-background-alt rounded-lg hover:bg-theme-surface-alt"
                >
                  Select Image
                </button>
              )}
            </div>

            {/* Categories */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-medium text-theme-text mb-4">Categories</h3>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={categoryInput}
                  onChange={(e) => setCategoryInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCategory())}
                  placeholder="Add category..."
                  className="flex-1 px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
                />
                <button
                  onClick={handleAddCategory}
                  className="px-3 py-2 text-sm font-medium text-theme-on-primary bg-theme-primary rounded-lg hover:bg-theme-primary-hover"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map(category => (
                  <span
                    key={category}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-theme-background-alt rounded-full text-sm"
                  >
                    {category}
                    <button
                      onClick={() => handleRemoveCategory(category)}
                      className="text-theme-text-muted hover:text-theme-text-muted"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Tags */}
            <div className="bg-theme-surface rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-medium text-theme-text mb-4">Tags</h3>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                  placeholder="Add tag..."
                  className="flex-1 px-3 py-2 bg-theme-surface text-theme-text border border-theme-border rounded-lg focus:outline-none focus:ring-2 focus:ring-theme-primary"
                />
                <button
                  onClick={handleAddTag}
                  className="px-3 py-2 text-sm font-medium text-theme-on-primary bg-theme-primary rounded-lg hover:bg-theme-primary-hover"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {tags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-theme-background-alt rounded-full text-sm"
                  >
                    {tag}
                    <button
                      onClick={() => handleRemoveTag(tag)}
                      className="text-theme-text-muted hover:text-theme-text-muted"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Media Picker Modal */}
      <MediaPickerDialog
        isOpen={isMediaPickerOpen}
        onClose={() => setIsMediaPickerOpen(false)}
        onSelectMedia={handleMediaSelect}
        onInsertGallery={(directive) => {
          if (contentFormat === 'markdown') {
            setContentMarkdown(prev => prev + '\n' + directive + '\n');
          } else if (editor) {
            editor.chain().focus().insertContent(`<p>${directive}</p>`).run();
          }
          setIsMediaPickerOpen(false);
        }}
        defaultTab={mediaPickerMode === 'featured' ? 'media' : undefined}
      />
    </div>
  );
};
