import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  Card,
  Dropdown,
  Input,
  Switch,
  Textarea,
  useToast,
} from "dara-ui";
import { api, useApi } from "../lib/api";
import { useStore } from "../lib/store";
import { can } from "../lib/utils";
import { Failed, Loading } from "../components/Paper";
import RichText from "./RichText";
import { ImageField, MediaPicker } from "./Media";
import type { Category, Post, PostFormat, PostStatus } from "../../shared/types";

// ============================================
// DRAFT
// ============================================
const blank = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  cover: "",
  categoryId: "",
  status: "draft" as PostStatus,
  format: "standard" as PostFormat,
  videoUrl: "",
  gallery: [] as string[],
  reviewScore: null as number | null,
  reviewPros: "",
  reviewCons: "",
  featured: false,
  breaking: false,
  editorsPick: false,
  allowComments: true,
  seoTitle: "",
  seoDescription: "",
  publishedAt: null as string | null,
  tags: "",
};

type Draft = typeof blank;

const toDraft = (post: Post): Draft => ({
  ...blank,
  ...Object.fromEntries(
    Object.keys(blank).map((key) => [key, post[key as keyof Post] ?? blank[key as keyof Draft]]),
  ),
  tags: post.tags.map((t) => t.name).join(", "),
});

// The date input works in local time, the database stores UTC
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

// ============================================
// FORM
// ============================================
const Form = ({ id, initial }: { id?: string; initial: Draft }) => {
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const { user } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const categories = useApi<{ categories: Category[] }>("/studio/categories");
  const editor = can(user, "editor");

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async (status: PostStatus) => {
    setBusy(true);
    try {
      const result = await api<{ id: string; status: PostStatus }>(
        id ? `/studio/posts/${id}` : "/studio/posts",
        id ? "PUT" : "POST",
        {
          ...draft,
          status,
          tags: draft.tags.split(",").map((t) => t.trim()).filter(Boolean),
        },
      );
      setDraft((current) => ({ ...current, status: result.status }));
      setDirty(false);
      toast.success(
        result.status === "pending" ? "Sent to the editors" : result.status === "published" ? "Published" : "Draft saved",
      );
      if (!id) navigate(`/studio/edit/${result.id}`, { replace: true });
    } catch (error) {
      toast.error((error as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="stack">
      <div className="row row-between">
        <h1>{id ? "Edit story" : "New story"}</h1>
        <div className="row">
          <Button variant="outline" disabled={busy} onClick={() => save("draft")}>
            Save draft
          </Button>
          <Button loading={busy} onClick={() => save("published")}>
            {editor ? "Publish" : "Submit for review"}
          </Button>
        </div>
      </div>

      <div className="editor-layout">
        <div className="stack" style={{ minWidth: 0 }}>
          <Input fullWidth size="lg" aria-label="Title" placeholder="Headline" value={draft.title} onChange={(e) => set("title", e.target.value)} />
          <Textarea fullWidth aria-label="Excerpt" placeholder="A short summary" maxLength={400} showCount autoGrow value={draft.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
          <RichText value={draft.content} onChange={(html) => set("content", html)} />

          {draft.format === "review" && (
            <Card>
              <div className="stack">
                <Input
                  label="Score (0-10)"
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={draft.reviewScore ?? ""}
                  onChange={(e) => set("reviewScore", e.target.value === "" ? null : Number(e.target.value))}
                />
                <Textarea label="Holds together" fullWidth value={draft.reviewPros} onChange={(e) => set("reviewPros", e.target.value)} />
                <Textarea label="Falls apart" fullWidth value={draft.reviewCons} onChange={(e) => set("reviewCons", e.target.value)} />
              </div>
            </Card>
          )}
        </div>

        <div className="stack">
          <Card>
            <div className="stack">
              <Dropdown
                label="Section"
                fullWidth
                value={draft.categoryId}
                onChange={(value) => set("categoryId", value)}
                options={[
                  { value: "", label: "No section" },
                  ...(categories.data?.categories.map((c) => ({ value: c.id, label: c.name })) ?? []),
                ]}
              />
              <Dropdown
                label="Format"
                fullWidth
                value={draft.format}
                onChange={(value) => set("format", value as PostFormat)}
                options={["standard", "video", "gallery", "review"].map((value) => ({
                  value,
                  label: value[0].toUpperCase() + value.slice(1),
                }))}
              />
              {draft.format === "video" && (
                <Input label="YouTube or Vimeo link" type="url" fullWidth value={draft.videoUrl} onChange={(e) => set("videoUrl", e.target.value)} />
              )}
              {draft.format === "gallery" && (
                <>
                  <div className="row">
                    {draft.gallery.map((src) => (
                      <button
                        key={src}
                        type="button"
                        className="thumb"
                        aria-label="Remove image"
                        onClick={() => set("gallery", draft.gallery.filter((x) => x !== src))}
                      >
                        <img src={src} alt="" />
                      </button>
                    ))}
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={() => setPicking(true)}>
                    Add gallery image
                  </Button>
                  <MediaPicker
                    open={picking}
                    onClose={() => setPicking(false)}
                    onPick={(url) => !draft.gallery.includes(url) && set("gallery", [...draft.gallery, url])}
                  />
                </>
              )}
              <ImageField label="Cover image" value={draft.cover} onChange={(url) => set("cover", url)} />
              <Input label="Tags, split by commas" fullWidth value={draft.tags} onChange={(e) => set("tags", e.target.value)} />
              <Switch label="Allow comments" checked={draft.allowComments} onCheckedChange={(v) => set("allowComments", v)} />
              {editor && (
                <>
                  <Switch label="Featured on top" checked={draft.featured} onCheckedChange={(v) => set("featured", v)} />
                  <Switch label="Breaking news" checked={draft.breaking} onCheckedChange={(v) => set("breaking", v)} />
                  <Switch label="Editor's pick" checked={draft.editorsPick} onCheckedChange={(v) => set("editorsPick", v)} />
                  <label className="stack" style={{ gap: 4 }}>
                    <span className="muted">Publish date, a future one schedules it</span>
                    <input
                      type="datetime-local"
                      className="native"
                      value={toLocal(draft.publishedAt)}
                      onChange={(e) =>
                        set("publishedAt", e.target.value ? new Date(e.target.value).toISOString() : null)
                      }
                    />
                  </label>
                </>
              )}
            </div>
          </Card>

          <Card>
            <div className="stack">
              <h3>Search engines</h3>
              <Input label="Link name" fullWidth placeholder="made from the headline" value={draft.slug} onChange={(e) => set("slug", e.target.value)} />
              <Input label="SEO title" fullWidth value={draft.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} />
              <Textarea label="SEO description" fullWidth maxLength={300} value={draft.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

const Editor = () => {
  const { id } = useParams();
  const { data, error } = useApi<{ post: Post }>(id ? `/studio/posts/${id}` : null);

  if (!id) return <Form key="new" initial={blank} />;
  if (error) return <Failed message={error} />;
  if (!data) return <Loading />;
  return <Form key={id} id={id} initial={toDraft(data.post)} />;
};

export default Editor;
