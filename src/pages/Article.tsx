import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Bookmark, Scissors } from "lucide-react";
import {
  AuthorCard,
  Breadcrumbs,
  Button,
  Callout,
  Card,
  Carousel,
  Comments,
  Divider,
  EmptyState,
  IconButton,
  ImageZoom,
  PostHeader,
  PostNav,
  Progress,
  Prose,
  ReactionBar,
  ReaderControls,
  ReadingProgress,
  ShareBar,
  SkeletonArticle,
  TableOfContents,
  Tag,
  useToast,
  type CommentSubmit,
} from "dara-ui";
import { api, useApi } from "../lib/api";
import { useStore } from "../lib/store";
import { can, videoEmbed } from "../lib/utils";
import { toCard } from "../components/Cards";
import type { ArticlePayload, PostSummary } from "../../shared/types";

// ============================================
// HELPERS
// ============================================
const withAnchors = (html: string) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const items = [...doc.querySelectorAll("h2, h3")].map((heading, index) => {
    heading.id = `part-${index + 1}`;
    return {
      id: heading.id,
      label: heading.textContent ?? "",
      level: Number(heading.tagName[1]),
    };
  });
  return { html: doc.body.innerHTML, items };
};

const neighbour = (post: PostSummary | null) =>
  post
    ? {
        title: post.title,
        href: `/article/${post.slug}`,
        coverImage: post.cover || undefined,
        category: post.category?.name,
      }
    : undefined;

// ============================================
// CLIPPINGS
// ============================================
const Clipper = ({
  target,
  postId,
}: {
  target: React.RefObject<HTMLDivElement | null>;
  postId: string;
}) => {
  const [quote, setQuote] = useState("");
  const toast = useToast();

  useEffect(() => {
    const onSelect = () => {
      const selection = window.getSelection();
      const inside =
        selection?.anchorNode && target.current?.contains(selection.anchorNode);
      const text = inside ? selection.toString().trim() : "";
      setQuote(text.length >= 3 ? text.slice(0, 500) : "");
    };

    document.addEventListener("selectionchange", onSelect);
    return () => document.removeEventListener("selectionchange", onSelect);
  }, [target]);

  if (!quote) return null;

  const clip = () =>
    api("/clippings", "POST", { postId, quote }).then(
      () => {
        toast.success("Clipped and saved to your account");
        window.getSelection()?.removeAllRanges();
      },
      (error: Error) => toast.error(error.message),
    );

  return (
    <div className="clip-button">
      <Button
        leftIcon={<Scissors size={16} />}
        onMouseDown={(event) => event.preventDefault()}
        onClick={clip}
      >
        Clip this
      </Button>
    </div>
  );
};

// ============================================
// STORY
// ============================================
const Story = ({ data }: { data: ArticlePayload }) => {
  const { post, author } = data;
  const { user, site } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(data.bookmarked);
  const content = useMemo(() => withAnchors(post.content), [post.content]);
  const embed = videoEmbed(post.videoUrl);
  const guestsBlocked = !user && !site?.settings.allowGuestComments;

  useEffect(() => {
    document.title = `${post.seoTitle || post.title} | ${site?.settings.name ?? "Broken Paper"}`;
  }, [post, site]);

  useEffect(() => {
    void api(`/posts/${post.id}/view`, "POST").catch(() => {});
  }, [post.id]);

  const report = (error: Error) => toast.error(error.message);

  const needsAccount = () => {
    if (user) return false;
    toast.info("Sign in to keep this");
    navigate("/login");
    return true;
  };

  const bookmark = (next: boolean) => {
    if (needsAccount()) return;
    setSaved(next);
    api(`/bookmarks/${post.id}`, "PUT", { saved: next }).catch(report);
  };

  const submitComment = async ({ body, author: who, parentId }: CommentSubmit) => {
    try {
      const result = await api<{ id: string; status: string }>(
        `/posts/${post.id}/comments`,
        "POST",
        { body, name: who.name, parentId },
      );
      if (result.status === "pending") toast.info("Your comment is waiting for approval");
      return { id: result.id, author: who, body, date: new Date(), likes: 0, liked: false, replies: [] };
    } catch (error) {
      report(error as Error);
      throw error;
    }
  };

  return (
    <article>
      <ReadingProgress target={bodyRef} glow />
      <Clipper target={bodyRef} postId={post.id} />

      {post.status !== "published" && (
        <Callout variant="warning">Preview: this story is not public yet.</Callout>
      )}

      {/* ===== Headline ===== */}
      <PostHeader
        title={post.title}
        excerpt={post.excerpt}
        category={post.category?.name}
        categoryHref={post.category ? `/category/${post.category.slug}` : undefined}
        author={{
          name: author.name,
          avatar: author.avatar || undefined,
          href: `/author/${author.username}`,
        }}
        date={post.publishedAt ?? post.updatedAt}
        readTime={post.readMinutes}
        views={post.views}
        coverImage={post.cover || undefined}
        coverAlt={post.title}
        breadcrumbs={
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              ...(post.category
                ? [{ label: post.category.name, href: `/category/${post.category.slug}` }]
                : []),
              { label: post.title },
            ]}
          />
        }
      />

      {/* ===== Body ===== */}
      <div className="article-layout">
        <div className="article-side sticky">
          {content.items.length > 1 && (
            <TableOfContents items={content.items} title="In this story" offset={100} />
          )}
        </div>

        <div className="article-main">
          <div className="row row-between" style={{ marginBottom: "1.5rem" }}>
            <ReaderControls variant="popover" target={bodyRef} persist />
            <IconButton
              toggle
              label={saved ? "Remove from shelf" : "Save to shelf"}
              icon={<Bookmark size={18} />}
              activeIcon={<Bookmark size={18} fill="currentColor" />}
              pressed={saved}
              onPressedChange={bookmark}
            />
          </div>

          {post.format === "video" && embed && (
            <iframe className="video" src={embed} title={post.title} allowFullScreen />
          )}

          {post.format === "gallery" && post.gallery.length > 0 && (
            <Carousel aspectRatio="3 / 2" loop dots arrows>
              {post.gallery.map((src, index) => (
                <ImageZoom key={src} src={src} alt={`${post.title} ${index + 1}`} aspectRatio="3 / 2" />
              ))}
            </Carousel>
          )}

          <div ref={bodyRef}>
            <Prose
              className="article-body"
              maxWidth="100%"
              dropCap
              dangerouslySetInnerHTML={{ __html: content.html }}
            />
          </div>

          {post.format === "review" && post.reviewScore !== null && (
            <Card>
              <div className="verdict">
                <Progress
                  variant="radial"
                  value={post.reviewScore}
                  max={10}
                  color="gradient"
                  showLabel
                  labelFormat={(value) => `${value}/10`}
                  radialSize={120}
                />
                <div>
                  <h3>Holds together</h3>
                  <p>{post.reviewPros}</p>
                </div>
                <div>
                  <h3>Falls apart</h3>
                  <p>{post.reviewCons}</p>
                </div>
              </div>
            </Card>
          )}

          <div className="row" style={{ marginTop: "2rem" }}>
            {post.tags.map((tag) => (
              <Tag key={tag.slug} href={`/tag/${tag.slug}`} hash>
                {tag.name}
              </Tag>
            ))}
          </div>

          <Divider variant="dashed" spacing="lg" label="fin" />

          <div className="row row-between">
            <ReactionBar
              defaultReactions={data.reactions}
              allowMultiple
              showAdd={false}
              onReact={(reaction, active) => {
                api(`/posts/${post.id}/react`, "POST", { reaction, active }).catch(report);
              }}
            />
            <ShareBar url={window.location.href} title={post.title} size="sm" />
          </div>

          <div style={{ marginBlock: "2rem" }}>
            <AuthorCard
              name={author.name}
              avatar={author.avatar || undefined}
              role={author.role}
              bio={author.bio}
              href={`/author/${author.username}`}
              posts={author.posts}
              followers={author.followers}
              showFollow={user?.id !== author.id}
              defaultFollowing={author.following}
              onFollowChange={(following) => {
                if (needsAccount()) return;
                api(`/authors/${author.id}/follow`, "POST", { following }).catch(report);
              }}
            />
          </div>

          <PostNav
            previous={neighbour(data.previous)}
            next={neighbour(data.next)}
            related={data.related.map(toCard)}
            relatedTitle="Cut from the same sheet"
          />

          {post.allowComments && post.status === "published" && (
            <div style={{ marginTop: "3rem" }}>
              {guestsBlocked && <Callout variant="info">Sign in to join the conversation.</Callout>}
              <Comments
                title="Notes in the margin"
                defaultComments={data.comments}
                currentUser={
                  user
                    ? {
                        name: user.name,
                        avatar: user.avatar || undefined,
                        badge: can(user, "author") ? user.role : undefined,
                      }
                    : undefined
                }
                showForm={!guestsBlocked}
                onSubmit={submitComment}
                onLike={(id, liked) => {
                  api(`/comments/${id}/like`, "POST", { liked }).catch(report);
                }}
              />
            </div>
          )}
        </div>

        <div className="article-side" />
      </div>
    </article>
  );
};

const Article = () => {
  const { slug } = useParams();
  const { data, error } = useApi<ArticlePayload>(`/posts/${slug}`);

  if (error) return <EmptyState variant="notFound" title={error} homeHref="/" />;
  if (!data) return <SkeletonArticle cover paragraphs={4} />;
  return <Story key={data.post.id} data={data} />;
};

export default Article;
