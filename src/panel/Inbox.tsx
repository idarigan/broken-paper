import { useState } from "react";
import { Link } from "react-router";
import { Check, Download, MailOpen, OctagonAlert } from "lucide-react";
import { Badge, Button, Card, EmptyState, IconButton, Table, Tabs } from "dara-ui";
import { useApi } from "../lib/api";
import { formatDate } from "../lib/utils";
import Confirm from "./Confirm";
import { useAction } from "./useAction";

// ============================================
// COMMENTS
// ============================================
interface Comment {
  id: string;
  body: string;
  status: string;
  created_at: string;
  slug: string;
  title: string;
  name: string;
}

export const Comments = () => {
  const [status, setStatus] = useState("pending");
  const { data, reload } = useApi<{ comments: Comment[] }>(`/admin/comments?status=${status}`);
  const act = useAction(reload);

  return (
    <div className="stack">
      <h1>Comments</h1>
      <Tabs
        activeValue={status}
        onChange={setStatus}
        items={[
          { label: "Waiting", value: "pending", content: null },
          { label: "Approved", value: "approved", content: null },
          { label: "Spam", value: "spam", content: null },
        ]}
      />
      {data && !data.comments.length && <EmptyState title="Nothing in this pile" />}
      {data?.comments.map((c) => (
        <Card key={c.id}>
          <div className="stack">
            <div className="row row-between">
              <span>
                <strong>{c.name}</strong>
                <span className="muted"> on <Link to={`/article/${c.slug}`}>{c.title}</Link>, {formatDate(c.created_at)}</span>
              </span>
              <span className="row">
                {status !== "approved" && (
                  <IconButton size="sm" color="success" label="Approve" icon={<Check size={16} />} onClick={() => act(`/admin/comments/${c.id}`, "PATCH", { status: "approved" }, "Approved")} />
                )}
                {status !== "spam" && (
                  <IconButton size="sm" color="warning" label="Mark as spam" icon={<OctagonAlert size={16} />} onClick={() => act(`/admin/comments/${c.id}`, "PATCH", { status: "spam" }, "Marked as spam")} />
                )}
                <Confirm label="Delete comment" onConfirm={() => act(`/admin/comments/${c.id}`, "DELETE", undefined, "Deleted")} />
              </span>
            </div>
            <p>{c.body}</p>
          </div>
        </Card>
      ))}
    </div>
  );
};

// ============================================
// LETTERS
// ============================================
interface Message {
  id: string;
  name: string;
  email: string;
  subject: string;
  body: string;
  is_read: number;
  created_at: string;
}

export const Messages = () => {
  const { data, reload } = useApi<{ messages: Message[] }>("/admin/messages");
  const act = useAction(reload);

  return (
    <div className="stack">
      <h1>Letters</h1>
      {data && !data.messages.length && <EmptyState title="No letters yet" />}
      {data?.messages.map((m) => (
        <Card key={m.id}>
          <div className="stack">
            <div className="row row-between">
              <span>
                <strong>{m.subject}</strong> {!m.is_read && <Badge size="sm">new</Badge>}
                <div className="muted">
                  {m.name} · <a href={`mailto:${m.email}`} target="_blank" rel="noreferrer">{m.email}</a> · {formatDate(m.created_at)}
                </div>
              </span>
              <span className="row">
                {!m.is_read && (
                  <IconButton size="sm" label="Mark as read" icon={<MailOpen size={16} />} onClick={() => act(`/admin/messages/${m.id}`, "PATCH")} />
                )}
                <Confirm label="Delete letter" onConfirm={() => act(`/admin/messages/${m.id}`, "DELETE", undefined, "Deleted")} />
              </span>
            </div>
            <p style={{ whiteSpace: "pre-line" }}>{m.body}</p>
          </div>
        </Card>
      ))}
    </div>
  );
};

// ============================================
// SUBSCRIBERS
// ============================================
interface Subscriber {
  email: string;
  created_at: string;
}

const exportCsv = (rows: Subscriber[]) => {
  // Cells starting like a formula are quoted so spreadsheets do not run them
  const cell = (value: string) => `"${/^[=+\-@]/.test(value) ? "'" : ""}${value.replace(/"/g, '""')}"`;
  const csv = ["email,date", ...rows.map((r) => `${cell(r.email)},${cell(r.created_at)}`)].join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = "subscribers.csv";
  link.click();
  URL.revokeObjectURL(link.href);
};

export const Subscribers = () => {
  const { data, reload } = useApi<{ subscribers: Subscriber[] }>("/admin/subscribers");
  const act = useAction(reload);

  return (
    <div className="stack">
      <div className="row row-between">
        <h1>Subscribers</h1>
        <Button variant="outline" leftIcon={<Download size={16} />} onClick={() => exportCsv(data?.subscribers ?? [])}>
          Export CSV
        </Button>
      </div>
      <div className="table-wrap">
        <Table<Subscriber>
          data={data?.subscribers ?? []}
          rowKey={(s) => s.email}
          emptyText="No subscribers yet"
          columns={[
            { key: "email", header: "Email", render: (s) => s.email },
            { key: "date", header: "Joined", render: (s) => formatDate(s.created_at) },
            {
              key: "actions",
              header: "",
              align: "end",
              render: (s) => (
                <Confirm label="Remove subscriber" onConfirm={() => act(`/admin/subscribers/${encodeURIComponent(s.email)}`, "DELETE", undefined, "Removed")} />
              ),
            },
          ]}
        />
      </div>
    </div>
  );
};
