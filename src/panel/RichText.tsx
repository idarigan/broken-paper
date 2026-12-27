import { useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import ImageExtension from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import { Button, IconButton, Input, Modal } from "dara-ui";
import { MediaPicker } from "./Media";

const RichText = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (html: string) => void;
}) => {
  const [picking, setPicking] = useState(false);
  const [linking, setLinking] = useState(false);
  const [url, setUrl] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false },
      }),
      ImageExtension,
      Placeholder.configure({ placeholder: "Start tearing..." }),
    ],
    content: value,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      h2: editor.isActive("heading", { level: 2 }),
      h3: editor.isActive("heading", { level: 3 }),
      bullet: editor.isActive("bulletList"),
      ordered: editor.isActive("orderedList"),
      quote: editor.isActive("blockquote"),
      code: editor.isActive("codeBlock"),
      link: editor.isActive("link"),
    }),
  });

  const chain = () => editor.chain().focus();

  const tools = [
    { label: "Bold", icon: <Bold size={16} />, on: active.bold, run: () => chain().toggleBold().run() },
    { label: "Italic", icon: <Italic size={16} />, on: active.italic, run: () => chain().toggleItalic().run() },
    { label: "Underline", icon: <Underline size={16} />, on: active.underline, run: () => chain().toggleUnderline().run() },
    { label: "Strike", icon: <Strikethrough size={16} />, on: active.strike, run: () => chain().toggleStrike().run() },
    { label: "Heading", icon: <Heading2 size={16} />, on: active.h2, run: () => chain().toggleHeading({ level: 2 }).run() },
    { label: "Subheading", icon: <Heading3 size={16} />, on: active.h3, run: () => chain().toggleHeading({ level: 3 }).run() },
    { label: "Bullet list", icon: <List size={16} />, on: active.bullet, run: () => chain().toggleBulletList().run() },
    { label: "Numbered list", icon: <ListOrdered size={16} />, on: active.ordered, run: () => chain().toggleOrderedList().run() },
    { label: "Quote", icon: <Quote size={16} />, on: active.quote, run: () => chain().toggleBlockquote().run() },
    { label: "Code", icon: <Code size={16} />, on: active.code, run: () => chain().toggleCodeBlock().run() },
    {
      label: "Link",
      icon: <Link2 size={16} />,
      on: active.link,
      run: () => {
        setUrl(editor.getAttributes("link").href ?? "");
        setLinking(true);
      },
    },
    { label: "Image", icon: <ImagePlus size={16} />, run: () => setPicking(true) },
    { label: "Divider", icon: <Minus size={16} />, run: () => chain().setHorizontalRule().run() },
    { label: "Undo", icon: <Undo2 size={16} />, run: () => chain().undo().run() },
    { label: "Redo", icon: <Redo2 size={16} />, run: () => chain().redo().run() },
  ];

  const applyLink = () => {
    if (url) chain().extendMarkRange("link").setLink({ href: url }).run();
    else chain().extendMarkRange("link").unsetLink().run();
    setLinking(false);
  };

  return (
    <div className="editor">
      <div className="editor-toolbar" role="toolbar" aria-label="Formatting">
        {tools.map((tool) => (
          <IconButton
            key={tool.label}
            type="button"
            size="sm"
            variant={tool.on ? "solid" : "ghost"}
            label={tool.label}
            title={tool.label}
            icon={tool.icon}
            onClick={tool.run}
          />
        ))}
      </div>

      <EditorContent editor={editor} className="article-body" />

      <MediaPicker open={picking} onClose={() => setPicking(false)} onPick={(src) => chain().setImage({ src }).run()} />

      <Modal isOpen={linking} onClose={() => setLinking(false)} title="Link" size="sm">
        <div className="stack">
          <Input type="url" fullWidth placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button type="button" onClick={applyLink}>Apply</Button>
        </div>
      </Modal>
    </div>
  );
};

export default RichText;
