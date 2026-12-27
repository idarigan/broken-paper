import { Link } from "react-router";
import { Play, Star } from "lucide-react";
import { BlogCard, Carousel, useTheme } from "dara-ui";
import { formatDate } from "../lib/utils";
import type { PostSummary } from "../../shared/types";

// ============================================
// LABELS
// ============================================
export const Strip = ({ post }: { post: PostSummary }) =>
  post.category ? (
    <Link
      to={`/category/${post.category.slug}`}
      className="strip"
      style={{ "--strip": post.category.color } as React.CSSProperties}
    >
      {post.category.name}
    </Link>
  ) : null;

export const Meta = ({ post }: { post: PostSummary }) => (
  <div className="row muted">
    <Link to={`/author/${post.author.username}`}>{post.author.name}</Link>
    <span>{formatDate(post.publishedAt)}</span>
    <span>{post.readMinutes} min</span>
    {post.format === "video" && <Play size={14} aria-label="Video" />}
    {post.reviewScore !== null && (
      <span className="row" style={{ gap: 4 }}>
        <Star size={14} /> {post.reviewScore}/10
      </span>
    )}
  </div>
);

// ============================================
// STORY CARDS
// ============================================
export const Story = ({
  post,
  variant = "card",
}: {
  post: PostSummary;
  variant?: "card" | "big" | "row";
}) => (
  <article className={`story ${variant === "row" ? "row-story" : variant}`}>
    <Link to={`/article/${post.slug}`} className="story-image" tabIndex={-1} aria-hidden="true">
      {post.cover && <img src={post.cover} alt="" loading="lazy" />}
    </Link>
    <div className="stack" style={{ gap: "0.4rem", minWidth: 0 }}>
      {variant !== "row" && <Strip post={post} />}
      <h3>
        <Link to={`/article/${post.slug}`}>{post.title}</Link>
      </h3>
      {variant !== "row" && <p>{post.excerpt}</p>}
      <Meta post={post} />
    </div>
  </article>
);

// ============================================
// CAROUSEL
// ============================================
export const toCard = (post: PostSummary) => ({
  title: post.title,
  excerpt: post.excerpt,
  coverImage: post.cover || undefined,
  author: post.author.name,
  authorAvatar: post.author.avatar || undefined,
  date: post.publishedAt ?? undefined,
  readTime: post.readMinutes,
  category: post.category?.name,
  link: `/article/${post.slug}`,
});

export const StoryCarousel = ({ posts }: { posts: PostSummary[] }) => {
  const { theme } = useTheme();

  return (
    <Carousel key={theme} perView={{ base: 1, sm: 2, lg: 3 }} gap={20} autoPlay={6000} loop>
      {posts.map((post) => (
        <BlogCard key={post.id} {...toCard(post)} glow="primary" />
      ))}
    </Carousel>
  );
};
