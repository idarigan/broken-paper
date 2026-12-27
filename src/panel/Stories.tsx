import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Eye, Pencil } from "lucide-react";
import { Badge, Button, Dropdown, IconButton, Input, Pagination, Table } from "dara-ui";
import { useApi } from "../lib/api";
import { formatDate } from "../lib/utils";
import { Failed, Loading } from "../components/Paper";
import Confirm from "./Confirm";
import { useAction } from "./useAction";
import type { Paged, PostSummary } from "../../shared/types";

export const statusBadge = (post: PostSummary) => {
  const scheduled =
    post.status === "published" && post.publishedAt! > new Date().toISOString();
  if (scheduled) return <Badge variant="secondary">scheduled</Badge>;

  const variant = { published: "success", pending: "warning", draft: "primary" } as const;
  return <Badge variant={variant[post.status]}>{post.status}</Badge>;
};

const Stories = () => {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const { data, error, reload } = useApi<Paged<PostSummary>>(
    `/studio/posts?status=${status}&page=${page}&q=${encodeURIComponent(q)}`,
  );
  const act = useAction(reload);

  return (
    <div className="stack">
      <div className="row row-between">
        <h1>Stories</h1>
        <Button onClick={() => navigate("/studio/new")}>New story</Button>
      </div>

      <div className="row">
        <Input
          type="search"
          aria-label="Search stories"
          placeholder="Search titles"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <Dropdown
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={[
            { value: "", label: "All statuses" },
            { value: "published", label: "Published" },
            { value: "pending", label: "Waiting for review" },
            { value: "draft", label: "Drafts" },
          ]}
        />
      </div>

      {error && <Failed message={error} />}
      {!data && !error && <Loading />}
      {data && (
        <div className="table-wrap">
          <Table<PostSummary>
            data={data.items}
            rowKey={(post) => post.id}
            emptyText="No stories yet"
            hoverable
            columns={[
              { key: "title", header: "Title", render: (p) => <Link to={`/studio/edit/${p.id}`}>{p.title}</Link> },
              { key: "status", header: "Status", render: statusBadge },
              { key: "author", header: "Author", render: (p) => p.author.name },
              { key: "views", header: "Views", numeric: true, render: (p) => p.views },
              { key: "date", header: "Date", render: (p) => formatDate(p.publishedAt ?? p.updatedAt) },
              {
                key: "actions",
                header: "",
                align: "end",
                render: (p) => (
                  <div className="row" style={{ flexWrap: "nowrap", justifyContent: "flex-end" }}>
                    <IconButton size="sm" label="View" icon={<Eye size={16} />} onClick={() => navigate(`/article/${p.slug}`)} />
                    <IconButton size="sm" label="Edit" icon={<Pencil size={16} />} onClick={() => navigate(`/studio/edit/${p.id}`)} />
                    <Confirm label="Delete story" onConfirm={() => act(`/studio/posts/${p.id}`, "DELETE", undefined, "Deleted")} />
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
      {data && data.pages > 1 && (
        <Pagination page={page} totalPages={data.pages} onPageChange={setPage} />
      )}
    </div>
  );
};

export default Stories;
