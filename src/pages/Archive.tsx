import { useParams, useSearchParams } from "react-router";
import { Breadcrumbs, EmptyState, Input, Pagination, Tabs } from "dara-ui";
import { useApi } from "../lib/api";
import { useStore } from "../lib/store";
import Aside from "../components/Aside";
import { Story } from "../components/Cards";
import { Failed, Loading } from "../components/Paper";
import type { Paged, PostSummary } from "../../shared/types";

type Kind = "latest" | "trending" | "search" | "category" | "tag";

const Archive = ({ kind }: { kind: Kind }) => {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { site } = useStore();

  const page = Number(params.get("page")) || 1;
  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? (kind === "trending" ? "popular" : "newest");

  const query = new URLSearchParams({ page: String(page), sort });
  if (kind === "category") query.set("category", slug);
  if (kind === "tag") query.set("tag", slug);
  if (kind === "search" && q) query.set("q", q);

  const { data, error } = useApi<Paged<PostSummary>>(`/posts?${query}`);
  const category = site?.categories.find((x) => x.slug === slug);

  const title = {
    latest: "Latest stories",
    trending: "Trending now",
    search: "Search the archive",
    category: category?.name ?? slug,
    tag: `#${slug}`,
  }[kind];

  const update = (values: Record<string, string>) =>
    setParams({ ...Object.fromEntries(params), ...values }, { replace: true });

  return (
    <div className="stack">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: title }]} />
      <h1>{title}</h1>
      {kind === "category" && <p className="muted">{category?.description}</p>}

      {kind === "search" && (
        <Input
          type="search"
          fullWidth
          aria-label="Search"
          placeholder="Type to search..."
          value={q}
          onChange={(event) => update({ q: event.target.value, page: "1" })}
        />
      )}

      <Tabs
        activeValue={sort}
        onChange={(value) => update({ sort: value, page: "1" })}
        items={[
          { label: "Newest", value: "newest", content: null },
          { label: "Most read", value: "popular", content: null },
        ]}
      />

      <div className="with-aside">
        <div className="stack" style={{ minWidth: 0 }}>
          {error && <Failed message={error} />}
          {!data && !error && <Loading />}
          {data && !data.items.length && (
            <EmptyState variant="noResults" title="Nothing here yet" query={q || undefined} />
          )}
          <div className="grid">
            {data?.items.map((post) => <Story key={post.id} post={post} />)}
          </div>
          {data && data.pages > 1 && (
            <Pagination
              page={page}
              totalPages={data.pages}
              onPageChange={(next) => update({ page: String(next) })}
            />
          )}
        </div>
        <Aside />
      </div>
    </div>
  );
};

export default Archive;
