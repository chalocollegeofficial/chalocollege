"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, formatDate } from "@/lib/api";
import type { Activity, CrmOptions, Lead } from "@/lib/types";
import { Modal } from "./Modal";
import { useWorkspace } from "./WorkspaceProvider";

export function LeadEditor({
  lead,
  options,
  onClose,
  onSaved,
}: {
  lead: Lead | null;
  options: CrmOptions;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useWorkspace();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const canUpdate = user.capabilities.includes("leads.update");
  const canAssign = user.capabilities.includes("leads.assign");
  const loadActivities = async () => {
    if (lead)
      setActivities(await api<Activity[]>(`crm/leads/${lead.id}/activities/`));
  };
  useEffect(() => {
    if (lead)
      api<Activity[]>(`crm/leads/${lead.id}/activities/`)
        .then(setActivities)
        .catch((error) => setError(errorMessage(error)));
  }, [lead]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = Object.fromEntries(
      ["name", "phone", "email", "city", "interest", "message"].map((key) => [
        key,
        form.get(key) || "",
      ]),
    );
    if (canAssign)
      payload.owner = form.get("owner") ? Number(form.get("owner")) : null;
    payload.stage = form.get("stage") ? Number(form.get("stage")) : null;
    try {
      await api(lead ? `crm/leads/${lead.id}/` : "crm/leads/", {
        method: lead ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      onSaved();
      onClose();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setPending(false);
    }
  }
  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lead) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    setError("");
    try {
      await api(`crm/leads/${lead.id}/activities/`, {
        method: "POST",
        body: JSON.stringify({ note: form.get("note") }),
      });
      element.reset();
      await loadActivities();
      setMessage("Note added.");
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  async function addFollowUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lead) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    setError("");
    try {
      await api("crm/follow-ups/", {
        method: "POST",
        body: JSON.stringify({
          lead: lead.id,
          note: form.get("note"),
          due_at: new Date(String(form.get("due_at"))).toISOString(),
        }),
      });
      element.reset();
      onSaved();
      setMessage("Follow-up scheduled.");
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  return (
    <Modal
      title={lead ? lead.name : "Add a new enquiry"}
      onClose={onClose}
      wide
    >
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="form-success">
          {message}
        </p>
      )}
      <form onSubmit={save}>
        <div className="form-grid">
          <label>
            Student name
            <input
              name="name"
              defaultValue={lead?.name}
              required
              minLength={2}
              maxLength={160}
              disabled={!!lead && !canUpdate}
            />
          </label>
          <label>
            Phone
            <input
              name="phone"
              type="tel"
              defaultValue={lead?.phone}
              required={!lead}
              disabled={!!lead && !canUpdate}
            />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              defaultValue={lead?.email}
              disabled={!!lead && !canUpdate}
            />
          </label>
          <label>
            City
            <input
              name="city"
              defaultValue={lead?.city}
              disabled={!!lead && !canUpdate}
            />
          </label>
          <label>
            Course or college
            <input
              name="interest"
              defaultValue={lead?.interest}
              disabled={!!lead && !canUpdate}
            />
          </label>
          <label>
            Stage
            <select
              name="stage"
              defaultValue={lead?.stage || options.stages[0]?.id}
              disabled={!!lead && !canUpdate}
            >
              {options.stages.map((stage) => (
                <option value={stage.id} key={stage.id}>
                  {stage.name}
                </option>
              ))}
            </select>
          </label>
          {canAssign && (
            <label>
              Assigned counselor
              <select name="owner" defaultValue={lead?.owner || ""}>
                <option value="">Unassigned</option>
                {options.agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.first_name || agent.username} {agent.last_name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <label>
          Enquiry details
          <textarea
            name="message"
            defaultValue={lead?.message}
            rows={3}
            disabled={!!lead && !canUpdate}
          />
        </label>
        {(!lead || canUpdate) && (
          <button className="button" disabled={pending}>
            {pending ? "Saving…" : lead ? "Save changes" : "Add enquiry"}
          </button>
        )}
      </form>
      {lead && (
        <div className="lead-provenance">
          <span className={`source-pill source-${lead.source}`}>
            {lead.source}
          </span>
          <span>Received {formatDate(lead.created_at)}</span>
          {lead.campaign_id && <span>Campaign {lead.campaign_id}</span>}
          {lead.form_id && <span>Form {lead.form_id}</span>}
          {lead.source_page && <span>Page: {lead.source_page}</span>}
        </div>
      )}
      {lead && canUpdate && (
        <div className="lead-detail-grid">
          <section>
            <h3>Add a conversation note</h3>
            <form onSubmit={addNote}>
              <label className="sr-only" htmlFor="lead-note">
                Conversation note
              </label>
              <textarea
                id="lead-note"
                name="note"
                required
                rows={3}
                maxLength={5000}
                placeholder="What did you discuss?"
              />
              <button className="button button-small button-outline">
                Add note
              </button>
            </form>
          </section>
          <section>
            <h3>Schedule a follow-up</h3>
            <form onSubmit={addFollowUp}>
              <label>
                Due date and time
                <input name="due_at" type="datetime-local" required />
              </label>
              <label>
                Next action
                <input
                  name="note"
                  required
                  maxLength={1000}
                  placeholder="Call about course eligibility"
                />
              </label>
              <button className="button button-small button-outline">
                Schedule follow-up
              </button>
            </form>
          </section>
        </div>
      )}
      {lead && (
        <section className="activity-feed">
          <h3>Conversation history</h3>
          {activities.length ? (
            activities.map((activity) => (
              <article key={activity.id}>
                <div>
                  <strong>{activity.actor_name}</strong>
                  <time>{formatDate(activity.created_at)}</time>
                </div>
                <p>{activity.note}</p>
              </article>
            ))
          ) : (
            <p className="muted">No conversation notes yet.</p>
          )}
        </section>
      )}
    </Modal>
  );
}
