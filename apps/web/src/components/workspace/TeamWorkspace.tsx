"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Paginated, RoleConfiguration, TeamUser } from "@/lib/types";
import { Modal } from "./Modal";
import { useWorkspace } from "./WorkspaceProvider";
import { TeamAccountActions } from "./TeamAccountActions";

async function fetchTeamUsers(signal?: AbortSignal) {
  const users: TeamUser[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext) {
    const result = await api<Paginated<TeamUser>>(`team/users/?page=${page}`, { signal });
    users.push(...result.results);
    hasNext = Boolean(result.next);
    page += 1;
  }
  return users;
}

export function TeamWorkspace() {
  const { user, refreshUser } = useWorkspace();
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [configuration, setConfiguration] = useState<RoleConfiguration | null>(
    null,
  );
  const [editor, setEditor] = useState<TeamUser | "new" | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const canTeam = user.capabilities.includes("team.manage");
  const canRoles = user.capabilities.includes("roles.manage");
  const selfEdit = editor !== null && editor !== "new" && editor.id === user.id;
  const load = useCallback(async () => {
    try {
      const [users, config] = await Promise.all([
        canTeam ? fetchTeamUsers() : null,
        canRoles ? api<RoleConfiguration>("team/roles/") : null,
      ]);
      setUsers(users || []);
      setConfiguration(config);
      setError("");
    } catch (error) {
      setError(errorMessage(error));
    }
  }, [canTeam, canRoles]);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      canTeam
        ? fetchTeamUsers(controller.signal)
        : null,
      canRoles
        ? api<RoleConfiguration>("team/roles/", { signal: controller.signal })
        : null,
    ])
      .then(([users, config]) => {
        setUsers(users || []);
        setConfiguration(config);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(errorMessage(error));
      });
    return () => controller.abort();
  }, [canTeam, canRoles]);
  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    const payload: Record<string, unknown> = {
      first_name: form.get("first_name") || "",
      last_name: form.get("last_name") || "",
      email: form.get("email") || "",
      role: Number(form.get("role")),
      is_active: form.get("is_active") === "on",
    };
    if (selfEdit) {
      delete payload.role;
      delete payload.is_active;
    }
    if (form.get("password")) payload.password = form.get("password");
    setSaving(true);
    try {
      await api(
        editor && editor !== "new" ? `team/users/${editor.id}/` : "team/users/",
        {
          method: editor === "new" ? "POST" : "PATCH",
          body: JSON.stringify(payload),
        },
      );
      setEditor(null);
      await load();
      setMessage("Team account saved.");
    } catch (error) {
      setError(errorMessage(error));
    }
    setSaving(false);
  }
  async function saveRole(roleId: number, capabilities: string[]) {
    try {
      await api(`team/roles/${roleId}/`, {
        method: "PATCH",
        body: JSON.stringify({ capabilities }),
      });
      await load();
      await refreshUser();
      setMessage("Role permissions updated.");
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  if (!canTeam && !canRoles)
    return (
      <section className="panel">
        <h1>Administration access is not assigned.</h1>
      </section>
    );
  return (
    <>
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">
            The right access, for the right people
          </span>
          <h1>Team & permissions</h1>
          <p>
            Developers manage administrators and all team accounts. Administrators manage the team except developer accounts.
          </p>
        </div>
        {canTeam && (
          <button
            className="button button-small"
            onClick={() => setEditor("new")}
          >
            <Plus size={16} />
            Add team member
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="form-success" role="status">
          {message}
        </p>
      )}
      {canTeam && (
        <section className="panel">
          <div className="panel-heading">
            <h2>Team accounts</h2>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Login email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <strong>
                        {`${member.first_name} ${member.last_name}`.trim() ||
                          member.username}
                      </strong>
                      <small>{member.email}</small>
                    </td>
                    <td>{member.email || "Email not assigned"}</td>
                    <td>{member.role_name}</td>
                    <td>
                      <span className="status-pill">
                        {member.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <TeamAccountActions member={member} onEdit={() => setEditor(member)} onChanged={async (message) => { await load(); setMessage(message); }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {configuration && (
        <section className="permissions-section">
          <h2>Role permissions</h2>
          <p className="muted">
            Developer accounts and permissions can only be changed by a developer.
            Staff and SEO accounts cannot manage team access.
          </p>
          <div className="role-grid">
            {configuration.roles.map((role) => (
              <form
                key={`${role.id}-${role.capabilities.join(",")}`}
                className="panel role-card"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const capabilities = form.getAll("capability").map(String);
                  if (["admin", "developer"].includes(role.slug)) capabilities.push("team.manage", "roles.manage");
                  void saveRole(role.id, capabilities);
                }}
              >
                <h3>{role.name}</h3>
                <div className="capability-list">
                  {Object.entries(configuration.capabilities).map(
                    ([key, label]) => (
                      <label className="checkbox-label" key={key}>
                        <input
                          type="checkbox"
                          name="capability"
                          value={key}
                          defaultChecked={role.capabilities.includes(key)}
                          disabled={!role.can_manage || ["team.manage", "roles.manage"].includes(key) || (user.role !== "developer" && !user.capabilities.includes(key))}
                        />
                        {label}
                      </label>
                    ),
                  )}
                </div>
                <button className="button button-small button-outline" disabled={!role.can_manage}>
                  Save {role.name} permissions
                </button>
              </form>
            ))}
          </div>
        </section>
      )}
      {editor && (
        <Modal
          title={editor === "new" ? "Add a team member" : "Manage team member"}
          onClose={() => setEditor(null)}
        >
          <form onSubmit={saveUser}>
            <div className="form-grid">
              <label>
                First name
                <input
                  name="first_name"
                  defaultValue={editor !== "new" ? editor.first_name : ""}
                />
              </label>
              <label>
                Last name
                <input
                  name="last_name"
                  defaultValue={editor !== "new" ? editor.last_name : ""}
                />
              </label>
            </div>
            <label>
              Login email
              <input
                type="email"
                name="email"
                required
                autoComplete="off"
                defaultValue={editor !== "new" ? editor.email : ""}
              />
            </label>
            <label htmlFor="team-user-role">Role</label>
              <select
                id="team-user-role"
                name="role"
                required
                disabled={editor !== "new" && editor.id === user.id}
                defaultValue={editor !== "new" ? editor.role || "" : ""}
              >
                <option value="" disabled>
                  Select a role
                </option>
                {configuration?.roles.filter((role) => role.can_manage).map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            {editor === "new" && <label>
              Initial password
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={12}
                required
              />
            </label>}
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="is_active"
                disabled={editor !== "new" && editor.id === user.id}
                defaultChecked={editor === "new" || editor.is_active}
              />
              Account active
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="button" disabled={saving}>{saving ? "Saving…" : "Save team account"}</button>
          </form>
        </Modal>
      )}
    </>
  );
}
