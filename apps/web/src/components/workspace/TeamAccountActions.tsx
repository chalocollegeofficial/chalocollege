"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import type { TeamUser } from "@/lib/types";
import { Modal } from "./Modal";
import { useWorkspace } from "./WorkspaceProvider";

export function TeamAccountActions({
  member,
  onEdit,
  onChanged,
}: {
  member: TeamUser;
  onEdit: () => void;
  onChanged: (message: string) => Promise<void>;
}) {
  const { user } = useWorkspace();
  const router = useRouter();
  const [action, setAction] = useState<"password" | "delete" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const identity = member.email || member.username;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    if (
      action === "password" &&
      form.get("password") !== form.get("confirmation")
    ) {
      setError("The passwords do not match.");
      return;
    }
    if (action === "delete" && form.get("confirmation") !== identity) {
      setError("Enter the account email exactly to confirm deletion.");
      return;
    }
    setBusy(true);
    try {
      await api(`team/users/${member.id}/`, {
        method: action === "delete" ? "DELETE" : "PATCH",
        ...(action === "password"
          ? { body: JSON.stringify({ password: form.get("password") }) }
          : {}),
      });
      if (action === "password" && member.id === user.id) {
        router.replace("/login");
        return;
      }
      setAction(null);
      await onChanged(
        action === "delete"
          ? "Team account deleted. Leads and follow-ups were retained."
          : "Password updated. The account must sign in again.",
      );
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  if (!member.can_manage)
    return <span className="muted">Developer access required</span>;
  return (
    <>
      <div className="team-account-actions">
        <button className="text-link" onClick={onEdit}>Manage</button>
        <button
          className="text-link"
          onClick={() => { setError(""); setAction("password"); }}
        >
          Reset password
        </button>
        {member.can_delete && (
          <button
            className="text-link team-delete-link"
            onClick={() => { setError(""); setAction("delete"); }}
          >
            Delete
          </button>
        )}
      </div>
      {action && (
        <Modal
          title={action === "password" ? "Reset account password" : "Delete team account"}
          onClose={() => { if (!busy) setAction(null); }}
        >
          <form onSubmit={submit} aria-busy={busy}>
            <p><strong>{identity}</strong></p>
            {action === "password" ? (
              <>
                <p>Set a password of at least 12 characters. Existing sessions will need to sign in again.</p>
                <label>
                  New password
                  <input type="password" name="password" autoComplete="new-password" required minLength={12} />
                </label>
                <label>
                  Confirm new password
                  <input type="password" name="confirmation" autoComplete="new-password" required minLength={12} />
                </label>
              </>
            ) : (
              <>
                <p>This permanently removes the login account. Leads, notes and follow-ups stay in the CRM; assignments to this person become unassigned.</p>
                <label>
                  Type {identity} to confirm
                  <input name="confirmation" required autoComplete="off" />
                </label>
              </>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="team-account-actions">
              <button
                className={`button button-small ${action === "delete" ? "button-danger" : ""}`}
                disabled={busy}
              >
                {busy ? "Saving…" : action === "delete" ? "Permanently delete account" : "Update password"}
              </button>
              <button
                type="button"
                className="button button-small button-outline"
                disabled={busy}
                onClick={() => setAction(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
