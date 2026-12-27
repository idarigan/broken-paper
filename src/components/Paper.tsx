import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Badge, EmptyState, SkeletonCard } from "dara-ui";
import type { PostSummary } from "../../shared/types";

// ============================================
// TORN EDGE
// ============================================
const edge = Array.from({ length: 61 }, (_, i) => {
  const height = 6 + ((i * 37) % 13) + (i % 3) * 2;
  return `L${i * 20} ${height}`;
}).join(" ");

export const Tear = ({ flip = false }: { flip?: boolean }) => (
  <svg
    className={flip ? "tear flip" : "tear"}
    viewBox="0 0 1200 22"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path d={`M0 22 ${edge} L1200 22 Z`} />
  </svg>
);

// ============================================
// MASTHEAD
// ============================================
export const Masthead = ({
  name,
  tagline,
  issue,
}: {
  name: string;
  tagline: string;
  issue: string;
}) => {
  const [tear, setTear] = useState(0);

  useEffect(() => {
    const update = () => setTear(Math.min(1, window.scrollY / 180));
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className="masthead" style={{ "--tear": tear } as React.CSSProperties}>
      <h1 className="masthead-title" aria-label={name}>
        <span className="masthead-half" aria-hidden="true">{name}</span>
        <span className="masthead-half" aria-hidden="true">{name}</span>
      </h1>
      <div className="dateline">
        <span>{issue}</span>
        <span>{tagline}</span>
        <span>
          {new Intl.DateTimeFormat("en-US", { dateStyle: "full" }).format(new Date())}
        </span>
      </div>
    </header>
  );
};

// ============================================
// TICKER
// ============================================
export const Ticker = ({ posts }: { posts: PostSummary[] }) => (
  <div className="ticker">
    <Badge variant="danger" glow>Breaking</Badge>
    <div className="ticker-window">
      <div className="ticker-track">
        {[0, 1].map((copy) =>
          posts.map((post) => (
            <Link
              key={`${copy}-${post.id}`}
              to={`/article/${post.slug}`}
              tabIndex={copy ? -1 : 0}
              aria-hidden={copy === 1}
            >
              ✂ {post.title}
            </Link>
          )),
        )}
      </div>
    </div>
  </div>
);

// ============================================
// STATES
// ============================================
export const SectionTitle = ({
  title,
  href,
  color,
}: {
  title: string;
  href?: string;
  color?: string;
}) => (
  <div className="section-title" style={color ? { borderColor: color } : undefined}>
    <h2>{title}</h2>
    {href && (
      <Link to={href} className="muted">
        See all →
      </Link>
    )}
  </div>
);

export const Loading = () => (
  <div className="grid" aria-busy="true">
    <SkeletonCard />
    <SkeletonCard />
    <SkeletonCard />
  </div>
);

export const Failed = ({ message }: { message: string }) => (
  <EmptyState
    variant="error"
    title="This page tore"
    description={message}
    onRetry={() => window.location.reload()}
  />
);
