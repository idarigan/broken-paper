import { Link } from "react-router";
import { Card, EmptyState, StatsWidget } from "dara-ui";
import { useApi } from "../lib/api";
import { Failed, Loading } from "../components/Paper";
import type { PostSummary } from "../../shared/types";

interface Stats {
  totals: Record<
    "published" | "pending" | "drafts" | "views" | "users" | "waiting" | "subscribers" | "unread",
    number
  >;
  top: PostSummary[];
  queue: PostSummary[];
}

const Dashboard = () => {
  const { data, error } = useApi<Stats>("/admin/stats");

  if (error) return <Failed message={error} />;
  if (!data) return <Loading />;

  const { totals } = data;
  const tiles = [
    ["Total views", totals.views],
    ["Published", totals.published],
    ["Waiting for review", totals.pending],
    ["Drafts", totals.drafts],
    ["People", totals.users],
    ["Comments to check", totals.waiting],
    ["Subscribers", totals.subscribers],
    ["Unread letters", totals.unread],
  ] as const;

  return (
    <div className="stack">
      <h1>Dashboard</h1>

      <div className="tiles">
        {tiles.map(([label, value]) => (
          <Card key={label}>
            <span className="muted">{label}</span>
            <strong className="tile-value">{Number(value).toLocaleString("en-US")}</strong>
          </Card>
        ))}
      </div>

      {data.top.length > 0 && (
        <StatsWidget
          title="Most read stories"
          variant="bar"
          stats={data.top.map((post) => ({
            label: post.title,
            value: post.views,
            max: Math.max(1, data.top[0].views),
            unit: " ",
            color: "primary",
          }))}
        />
      )}

      <Card>
        <div className="stack">
          <h3>Review queue</h3>
          {!data.queue.length && <EmptyState size="sm" title="The desk is clear" />}
          {data.queue.map((post) => (
            <Link key={post.id} to={`/studio/edit/${post.id}`} className="row row-between">
              <span>{post.title}</span>
              <span className="muted">{post.author.name}</span>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default Dashboard;
