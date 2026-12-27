import { useState } from "react";
import { Pencil } from "lucide-react";
import {
  Button,
  Dropdown,
  IconButton,
  Input,
  Modal,
  Switch,
  Table,
  Tag,
  Textarea,
} from "dara-ui";
import { useApi } from "../lib/api";
import Confirm from "./Confirm";
import { useAction } from "./useAction";
import type { Category, CategoryLayout, TagItem } from "../../shared/types";

const blank = {
  id: "",
  name: "",
  description: "",
  color: "#ff5a36",
  position: 0,
  onHome: true,
  layout: "grid" as CategoryLayout,
};

const Taxonomy = () => {
  const categories = useApi<{ categories: Category[] }>("/admin/categories");
  const tags = useApi<{ tags: TagItem[] }>("/admin/tags");
  const [editing, setEditing] = useState<typeof blank | null>(null);
  const act = useAction(categories.reload);
  const actTag = useAction(tags.reload);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const { id, ...data } = editing!;
    const ok = await act(id ? `/admin/categories/${id}` : "/admin/categories", id ? "PUT" : "POST", data);
    if (ok) setEditing(null);
  };

  return (
    <div className="stack">
      <div className="row row-between">
        <h1>Sections</h1>
        <Button onClick={() => setEditing(blank)}>New section</Button>
      </div>
      <p className="muted">Order and layout decide how the home page is built.</p>

      <div className="table-wrap">
        <Table<Category>
          data={categories.data?.categories ?? []}
          rowKey={(c) => c.id}
          columns={[
            { key: "name", header: "Name", render: (c) => <span className="strip" style={{ "--strip": c.color } as React.CSSProperties}>{c.name}</span> },
            { key: "position", header: "Order", numeric: true, render: (c) => c.position },
            { key: "layout", header: "Layout", render: (c) => c.layout },
            { key: "home", header: "On home", render: (c) => (c.onHome ? "Yes" : "No") },
            { key: "posts", header: "Stories", numeric: true, render: (c) => c.posts },
            {
              key: "actions",
              header: "",
              align: "end",
              render: (c) => (
                <div className="row" style={{ flexWrap: "nowrap", justifyContent: "flex-end" }}>
                  <IconButton size="sm" label="Edit" icon={<Pencil size={16} />} onClick={() => setEditing(c)} />
                  <Confirm label="Delete section" onConfirm={() => act(`/admin/categories/${c.id}`, "DELETE", undefined, "Deleted")} />
                </div>
              ),
            },
          ]}
        />
      </div>

      <h2>Tags</h2>
      <div className="row">
        {tags.data?.tags.map((tag) => (
          <Tag key={tag.id} removable onRemove={() => actTag(`/admin/tags/${tag.id}`, "DELETE", undefined, "Tag removed")}>
            {tag.name} ({tag.posts})
          </Tag>
        ))}
      </div>

      <Modal isOpen={!!editing} onClose={() => setEditing(null)} title="Section">
        {editing && (
          <form className="stack" onSubmit={save}>
            <Input label="Name" fullWidth required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            <Textarea label="Description" fullWidth value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            <label className="row">
              <span>Color</span>
              <input type="color" value={editing.color} onChange={(e) => setEditing({ ...editing, color: e.target.value })} />
            </label>
            <Input label="Order" type="number" min={0} value={editing.position} onChange={(e) => setEditing({ ...editing, position: Number(e.target.value) })} />
            <Dropdown
              label="Home layout"
              value={editing.layout}
              onChange={(value) => setEditing({ ...editing, layout: value as CategoryLayout })}
              options={[
                { value: "lead", label: "Big story with a list" },
                { value: "grid", label: "Grid" },
                { value: "list", label: "List" },
                { value: "carousel", label: "Carousel" },
              ]}
            />
            <Switch label="Show on the home page" checked={editing.onHome} onCheckedChange={(onHome) => setEditing({ ...editing, onHome })} />
            <Button type="submit">Save</Button>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default Taxonomy;
