'use client';

import { Button } from '@futuretech/ui';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

/** Lesson text is sanitised again by the server; this only decides what is comfortable to type. */
export function RichText({
  initial,
  onChange,
}: {
  initial: string;
  onChange: (html: string) => void;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false } }),
    ],
    content: initial,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          'lesson-content min-h-40 rounded-md border border-border p-3 focus-visible:outline-2',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Nội dung bài học',
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  });
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive('bold'),
      italic: current?.isActive('italic'),
      heading: current?.isActive('heading', { level: 2 }),
      bullet: current?.isActive('bulletList'),
      ordered: current?.isActive('orderedList'),
    }),
  });
  const tools = [
    ['Đậm', active?.bold, () => editor?.chain().focus().toggleBold().run()],
    ['Nghiêng', active?.italic, () => editor?.chain().focus().toggleItalic().run()],
    ['Tiêu đề', active?.heading, () => editor?.chain().focus().toggleHeading({ level: 2 }).run()],
    ['Gạch đầu dòng', active?.bullet, () => editor?.chain().focus().toggleBulletList().run()],
    ['Đánh số', active?.ordered, () => editor?.chain().focus().toggleOrderedList().run()],
  ] as const;
  return (
    <div className="space-y-2">
      <div role="toolbar" aria-label="Định dạng" className="flex flex-wrap gap-1">
        {tools.map(([label, pressed, run]) => (
          <Button key={label} variant="outline" aria-pressed={Boolean(pressed)} onClick={run}>
            {label}
          </Button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
