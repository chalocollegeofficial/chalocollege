"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Paginated, RoleConfiguration, TeamUser } from "@/lib/types";
import { Modal } from "./Modal";
import { useWorkspace } from "./WorkspaceProvider";

export function TeamWorkspace() {
  const { user, refreshUser } = useWorkspace();
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [configuration, setConfiguration] = useState<RoleConfiguration | null>(
    null,
  );
  const [editor, setEditor] = useState<TeamUser | "new" | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const canTeam = user.capabilities.includes("team.manage");
  const canRoles = user.capabilities.includes("roles.manage");
  const load = useCallback(async () => {
    try {
      const [users, config] = await Promise.all([
        canTeam ? api<Paginated<TeamUser>>("team/users/") : null,
        canRoles ? api<RoleConfiguration>("team/roles/") : null,
      ]);
      setUsers(users?.results || []);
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
        ? api<Paginated<TeamUser>>("team/users/", { signal: controller.signal })
        : null,
      canRoles
        ? api<RoleConfiguration>("team/roles/", { signal: controller.signal })
        : null,
    ])
      .then(([users, config]) => {
        setUsers(users?.results || []);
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
      username: form.get("username"),
      first_name: form.get("first_name") || "",
      last_name: form.get("last_name") || "",
      email: form.get("email") || "",
      role: Number(form.get("role")),
      is_active: form.get("is_active") === "on",
    };
    if (form.get("password")) payload.password = form.get("password");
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
            Four roles. Clear responsibilities. Access managed in one place.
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
                  <th>Username</th>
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
                    <td>{member.username}</td>
                    <td>{member.role_name}</td>
                    <td>
                      <span className="status-pill">
                        {member.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="text-link"
                        onClick={() => setEditor(member)}
                      >
                        Manage
                      </button>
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
            Staff access can be limited to assigned enquiries. SEO and developer
            access do not include student contact data unless you grant it.
          </p>
          <div className="role-grid">
            {configuration.roles.map((role) => (
              <form
                key={`${role.id}-${role.capabilities.join(",")}`}
                className="panel role-card"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void saveRole(role.id, form.getAll("capability").map(String));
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
                        />
                        {label}
                      </label>
                    ),
                  )}
                </div>
                <button className="button button-small button-outline">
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
              Username
              <input
                name="username"
                required
                defaultValue={editor !== "new" ? editor.username : ""}
                autoComplete="off"
              />
            </label>
            <label>
              Email
              <input
                type="email"
                name="email"
                defaultValue={editor !== "new" ? editor.email : ""}
              />
            </label>
            <label>
              Role
              <select
                name="role"
                required
                defaultValue={editor !== "new" ? editor.role || "" : ""}
              >
                <option value="" disabled>
                  Select a role
                </option>
                {configuration?.roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {editor === "new"
                ? "Initial password"
                : "New password (leave blank to keep current)"}
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={12}
                required={editor === "new"}
              />
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="is_active"
                defaultChecked={editor === "new" || editor.is_active}
              />
              Account active
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="button">Save team account</button>
          </form>
        </Modal>
      )}
    </>
  );
}
