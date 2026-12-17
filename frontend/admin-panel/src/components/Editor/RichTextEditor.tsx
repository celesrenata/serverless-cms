import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import CodeBlock from '@tiptap/extension-code-block';
import Link from '@tiptap/extension-link';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import { DOMParser as PMDOMParser } from '@tiptap/pm/model';
import { useEffect, useState } from 'react';
import { EditorToolbar } from './EditorToolbar';
import { MediaPickerDialog } from './MediaPickerDialog';
import type { Media } from '../../types/media';

interface RichTextEditorProps {
  content: string;
  onChange: (content: string) => void;
  onMediaInsert: () => void;
  onEditorReady?: (editor: Editor) => void;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  content,
  onChange,
  onMediaInsert: _onMediaInsert,
  onEditorReady
}) => {
  const [mediaDialogOpen, setMediaDialogOpen] = useState(false);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false, // We'll use the separate CodeBlock extension
      }),
      Image.configure({
        inline: true,
        allowBase64: false,
        HTMLAttributes: {
          class: 'editor-image',
        },
      }),
      CodeBlock.configure({
        HTMLAttributes: {
          class: 'code-block',
        },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-theme-primary underline',
        },
      }),
      // Tables — markdown content (remark-gfm) renders <table> HTML; without
      // these extensions TipTap drops the table markup and flattens cells
      // into a single run-together paragraph.
      Table.configure({
        resizable: false,
        HTMLAttributes: {
          class: 'editor-table',
        },
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'tiptap-editor prose prose-sm sm:prose lg:prose-lg xl:prose-xl max-w-none focus:outline-none min-h-[400px] p-4',
      },
    },
  });

  // Update editor content when prop changes (for external updates)
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      // TipTap's string pipeline runs removeWhitespaces() first, which strips
      // the "\n" text nodes between shiki <span class="line"> elements inside
      // <pre> — flattening code blocks into one run-together line. Bypass it:
      // parse the HTML into a ProseMirror fragment ourselves (no stripping)
      // and hand the fragment to setContent, which accepts fragments as-is.
      //
      // Do NOT pass a global preserveWhitespace:'full' — that also preserves
      // the "\n" between block elements (</p>\n<p>), which TipTap turns into
      // empty paragraphs and the layout fills with stray vertical gaps. The
      // CodeBlock extension's own parseHTML rule already sets
      // preserveWhitespace:'full' for <pre>, so code-block newlines survive
      // without the global option.
      const parsed = new DOMParser().parseFromString(
        `<body>${content}</body>`,
        'text/html',
      );
      const fragment = PMDOMParser.fromSchema(editor.schema).parse(parsed.body);
      editor.commands.setContent(fragment, false);
    }
  }, [content, editor]);

  // Notify parent when editor is ready
  useEffect(() => {
    if (editor && onEditorReady) {
      onEditorReady(editor);
    }
  }, [editor, onEditorReady]);

  if (!editor) {
    return <div>Loading editor...</div>;
  }

  const handleMediaSelect = (media: Media) => {
    if (editor) {
      editor.chain().focus().setImage({ src: media.s3_url, alt: media.metadata?.alt_text || media.filename }).run();
    }
  };

  const handleGalleryInsert = (directive: string) => {
    if (editor) {
      editor.chain().focus().insertContent(`<p>${directive}</p>`).run();
    }
  };

  return (
    <div className="border border-theme-border rounded-lg overflow-hidden bg-theme-surface">
      <EditorToolbar editor={editor} onMediaInsert={() => setMediaDialogOpen(true)} onGalleryInsert={() => setMediaDialogOpen(true)} />
      <div className="border-t border-theme-border">
        <EditorContent editor={editor} />
      </div>
      <MediaPickerDialog
        isOpen={mediaDialogOpen}
        onClose={() => setMediaDialogOpen(false)}
        onSelectMedia={handleMediaSelect}
        onInsertGallery={handleGalleryInsert}
      />
    </div>
  );
};
