import { Dropdown, Switch, Table } from "dara-ui";
import { useApi } from "../lib/api";
import { useStore } from "../lib/store";
import { useAction } from "./useAction";
import type { Role } from "../../shared/types";

interface Person {
  id: string;
  name: string;
  username: string;
  email: string;
  role: Role;
  banned: number;
}

const Users = () => {
  const { user } = useStore();
  const { data, reload } = useApi<{ users: Person[] }>("/admin/users");
  const act = useAction(reload);

  const update = (person: Person, change: { role?: Role; banned?: boolean }) =>
    act(`/admin/users/${person.id}`, "PATCH", {
      role: change.role ?? person.role,
      banned: change.banned ?? Boolean(person.banned),
    });

  return (
    <div className="stack">
      <h1>People</h1>
      <p className="muted">Authors write and submit, editors publish, admins run everything.</p>
      <div className="table-wrap tall">
        <Table<Person>
          data={data?.users ?? []}
          rowKey={(p) => p.id}
          columns={[
            { key: "name", header: "Name", render: (p) => `${p.name} (@${p.username})` },
            { key: "email", header: "Email", render: (p) => p.email },
            {
              key: "role",
              header: "Role",
              render: (p) => (
                <Dropdown
                  size="sm"
                  disabled={p.id === user?.id}
                  value={p.role}
                  onChange={(role) => update(p, { role: role as Role })}
                  options={["reader", "author", "editor", "admin"].map((r) => ({ value: r, label: r }))}
                />
              ),
            },
            {
              key: "banned",
              header: "Suspended",
              render: (p) => (
                <Switch
                  aria-label="Suspended"
                  disabled={p.id === user?.id}
                  checked={Boolean(p.banned)}
                  onCheckedChange={(banned) => update(p, { banned })}
                />
              ),
            },
          ]}
        />
      </div>
    </div>
  );
};

export default Users;
