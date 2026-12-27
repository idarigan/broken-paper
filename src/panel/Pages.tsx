import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button, IconButton, Input, Switch, Table } from "dara-ui";
import { useApi } from "../lib/api";
import RichText from "./RichText";
import Confirm from "./Confirm";
import { useAction } from "./useAction";
import type { PageItem } from "../../shared/types";

const blank = { id: "", title: "", content: "", published: true, inFooter: true };

const Pages = () => {
  const { data, reload } = useApi<{ pages: PageItem[] }>("/admin/pages");
  const [editing, setEditing] = useState<typeof blank | null>(null);
  const act = useAction(reload);

  const save = async () => {
    const { id, title, content, published, inFooter } = editing!;
    const ok = await act(id ? `/admin/pages/${id}` : "/admin/pages", id ? "PUT" : "POST", {
      title,
      content,
      published,
      inFooter,
    });
    if (ok) setEditing(null);
  };

  if (editing) {
    return (
      <div className="stack">
        <div className="row row-between">
          <h1>{editing.id ? "Edit page" : "New page"}</h1>
          <div className="row">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save}>Save page</Button>
          </div>
        </div>
        <Input label="Title" fullWidth value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
        <div className="row">
          <Switch label="Published" checked={editing.published} onCheckedChange={(published) => setEditing((p) => p && { ...p, published })} />
          <Switch label="Link in footer" checked={editing.inFooter} onCheckedChange={(inFooter) => setEditing((p) => p && { ...p, inFooter })} />
        </div>
        <RichText value={editing.content} onChange={(content) => setEditing((p) => p && { ...p, content })} />
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row row-between">
        <h1>Pages</h1>
        <Button onClick={() => setEditing(blank)}>New page</Button>
      </div>
      <div className="table-wrap">
        <Table<PageItem>
          data={data?.pages ?? []}
          rowKey={(p) => p.id}
          emptyText="No pages yet"
          columns={[
            { key: "title", header: "Title", render: (p) => p.title },
            { key: "slug", header: "Address", render: (p) => `/page/${p.slug}` },
            { key: "published", header: "Published", render: (p) => (p.published ? "Yes" : "No") },
            {
              key: "actions",
              header: "",
              align: "end",
              render: (p) => (
                <div className="row" style={{ flexWrap: "nowrap", justifyContent: "flex-end" }}>
                  <IconButton size="sm" label="Edit" icon={<Pencil size={16} />} onClick={() => setEditing(p)} />
                  <Confirm label="Delete page" onConfirm={() => act(`/admin/pages/${p.id}`, "DELETE", undefined, "Deleted")} />
                </div>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
};

export default Pages;
