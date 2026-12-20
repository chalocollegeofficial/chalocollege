"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  Inbox,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { api, errorMessage, formatDate } from "@/lib/api";
import type { CrmOptions, FollowUp, Lead, Paginated } from "@/lib/types";
import { useWorkspace } from "./WorkspaceProvider";
import { LeadEditor } from "./LeadEditor";

export function CrmWorkspace() {
  const { user } = useWorkspace();
  const [data, setData] = useState<Paginated<Lead> | null>(null);
  const [options, setOptions] = useState<CrmOptions>({
    stages: [],
    agents: [],
  });
  const [tasks, setTasks] = useState<FollowUp[]>([]);
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("");
  const [stage, setStage] = useState("");
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<"leads" | "follow-ups">("leads");
  const [editor, setEditor] = useState<Lead | "new" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const access =
    user.capabilities.includes("leads.view_all") ||
    user.capabilities.includes("leads.view_assigned");
  const load = useCallback(async () => {
    if (!access) return;
    setBusy(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        q: search,
        source,
        stage,
      });
      const [leads, crmOptions, followUps] = await Promise.all([
        api<Paginated<Lead>>(`crm/leads/?${query}`),
        api<CrmOptions>("crm/options/"),
        api<Paginated<FollowUp>>("crm/follow-ups/"),
      ]);
      setData(leads);
      setOptions(crmOptions);
      setTasks(followUps.results);
      setError("");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }, [access, page, search, source, stage]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 200);
    return () => clearTimeout(timer);
  }, [load]);
  async function complete(task: FollowUp) {
    const previous = tasks;
    setTasks((items) =>
      items.map((item) =>
        item.id === task.id ? { ...item, completed: !task.completed } : item,
      ),
    );
    try {
      await api(`crm/follow-ups/${task.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ completed: !task.completed }),
      });
      await load();
    } catch (error) {
      setTasks(previous);
      setError(errorMessage(error));
    }
  }
  if (!access)
    return (
      <section className="panel">
        <h1>CRM access is not assigned.</h1>
        <p>Ask your administrator to update your role permissions.</p>
      </section>
    );
  return (
    <>
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">Every enquiry deserves a next step</span>
          <h1>Admissions CRM</h1>
          <p>
            {user.capabilities.includes("leads.view_all")
              ? "Your complete admissions pipeline, in one place."
              : "Your assigned students, conversations, and follow-ups."}
          </p>
        </div>
        <div className="toolbar-actions">
          {user.capabilities.includes("leads.export") && (
            <a
              href="/api/crm/leads/export/"
              download="crm-leads.csv"
              className="button button-outline button-small"
            >
              <Download size={15} />
              Export CSV
            </a>
          )}
          {user.capabilities.includes("leads.create") && (
            <button
              className="button button-small"
              onClick={() => setEditor("new")}
            >
              <Plus size={16} />
              Add enquiry
            </button>
          )}
        </div>
      </div>
      {error && (
        <div className="form-error" role="alert">
          {error}
          <button className="text-link" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      <div className="workspace-tabs" role="tablist" aria-label="CRM views">
        <button
          role="tab"
          aria-selected={tab === "leads"}
          onClick={() => setTab("leads")}
        >
          Lead inbox <span>{data?.count || 0}</span>
        </button>
        <button
          role="tab"
          aria-selected={tab === "follow-ups"}
          onClick={() => setTab("follow-ups")}
        >
          Follow-ups{" "}
          <span>{tasks.filter((task) => !task.completed).length}</span>
        </button>
      </div>
      {tab === "leads" ? (
        <section className="panel crm-panel">
          <div className="crm-filters">
            <label className="search-field">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search enquiries"
                placeholder="Search name, phone, or interest"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label>
              <span className="sr-only">Lead source</span>
              <select
                value={source}
                onChange={(event) => {
                  setSource(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All sources</option>
                <option value="website">Website</option>
                <option value="meta">Meta Ads</option>
                <option value="google">Google Ads</option>
                <option value="manual">Manual</option>
              </select>
            </label>
            <label>
              <span className="sr-only">Lead stage</span>
              <select
                value={stage}
                onChange={(event) => {
                  setStage(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All stages</option>
                {options.stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="icon-button"
              aria-label="Refresh leads"
              disabled={busy}
              onClick={() => void load()}
            >
              <RefreshCw size={17} />
            </button>
          </div>
          {busy && !data ? (
            <div className="loading-state" role="status">
              <div className="skeleton" />
              <div className="skeleton" />
              <span className="sr-only">Loading enquiries</span>
            </div>
          ) : data?.results.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Interest</th>
                    <th>Source</th>
                    <th>Assigned to</th>
                    <th>Stage</th>
                    <th>Next follow-up</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((lead) => (
                    <tr key={lead.id}>
                      <td>
                        <button
                          className="table-name"
                          onClick={() => setEditor(lead)}
                        >
                          {lead.name}
                        </button>
                        <small>{lead.phone || lead.email}</small>
                      </td>
                      <td>
                        <span className="cell-ellipsis">
                          {lead.interest || "General guidance"}
                        </span>
                        {lead.city && <small>{lead.city}</small>}
                      </td>
                      <td>
                        <span className={`source-pill source-${lead.source}`}>
                          {lead.source}
                        </span>
                      </td>
                      <td>{lead.owner_name}</td>
                      <td>
                        <span className="status-pill">{lead.stage_name}</span>
                      </td>
                      <td>{formatDate(lead.next_follow_up)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <Inbox size={34} />
              <h2>
                {search || source || stage
                  ? "No matching enquiries."
                  : "Ready for your first enquiry."}
              </h2>
              <p>
                {search || source || stage
                  ? "Try adjusting the search or filters."
                  : "Website forms and connected Meta or Google lead forms will appear here."}
              </p>
            </div>
          )}
          {!!data?.count && (
            <div className="pagination">
              <span>
                {data.count} enquiries · Page {page}
              </span>
              <div>
                <button
                  className="icon-button"
                  aria-label="Previous page"
                  disabled={!data.previous || busy}
                  onClick={() => setPage((value) => value - 1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  className="icon-button"
                  aria-label="Next page"
                  disabled={!data.next || busy}
                  onClick={() => setPage((value) => value + 1)}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <h2>Scheduled follow-ups</h2>
          </div>
          {tasks.length ? (
            <div className="task-list">
              {tasks.map((task) => (
                <div
                  className={`task-row ${task.completed ? "is-complete" : ""}`}
                  key={task.id}
                >
                  <input
                    type="checkbox"
                    aria-label={`Complete follow-up for ${task.lead_name}`}
                    checked={task.completed}
                    onChange={() => void complete(task)}
                    disabled={!user.capabilities.includes("leads.update")}
                  />
                  <div>
                    <strong>{task.lead_name}</strong>
                    <p>{task.note}</p>
                  </div>
                  <time>{formatDate(task.due_at)}</time>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h2>No follow-ups scheduled.</h2>
              <p>Open a student enquiry to plan the next conversation.</p>
            </div>
          )}
        </section>
      )}
      {editor && (
        <LeadEditor
          lead={editor === "new" ? null : editor}
          options={options}
          onClose={() => setEditor(null)}
          onSaved={() => void load()}
        />
      )}
    </>
  );
}
