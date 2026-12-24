"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  RefreshCw,
  CircleCheck,
  CircleDashed,
} from "lucide-react";
import { api, errorMessage, formatDate } from "@/lib/api";
import type { SystemStatus } from "@/lib/types";
import { useWorkspace } from "./WorkspaceProvider";
import Link from "next/link";

export function DeveloperWorkspace() {
  const { user } = useWorkspace();
  const [data, setData] = useState<SystemStatus | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    try {
      setData(await api<SystemStatus>("system/status/"));
      setError("");
    } catch (error) {
      setError(errorMessage(error));
    }
  }, []);
  useEffect(() => {
    if (!user.capabilities.includes("system.view")) return;
    const controller = new AbortController();
    api<SystemStatus>("system/status/", { signal: controller.signal })
      .then(setData)
      .catch((error) => {
        if (!controller.signal.aborted) setError(errorMessage(error));
      });
    return () => controller.abort();
  }, [user.capabilities]);
  async function retry(id: number) {
    try {
      await api(`system/events/${id}/retry/`, { method: "POST" });
      setMessage("Event queued for retry.");
      await load();
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  if (!user.capabilities.includes("system.view"))
    return (
      <section className="panel">
        <h1>Developer access is not assigned.</h1>
      </section>
    );
  return (
    <>
      {user.capabilities.includes("promotions.manage") && <section className="panel"><h2>Portal promotions</h2><p>Manage sponsored colleges, exams and scholarships, including external organizers.</p><Link href="/dashboard/promotions" className="text-link">Manage sponsored placements <ArrowUpRight size={16} /></Link></section>}
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">Connected, observable, maintainable</span>
          <h1>Developer workspace</h1>
          <p>
            Integration readiness, lead delivery events, and system activity.
          </p>
        </div>
        <button
          className="button button-outline button-small"
          onClick={() => void load()}
        >
          <RefreshCw size={15} />
          Refresh status
        </button>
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
      {data && (
        <>
          <div className="metric-grid">
            <div className="metric-card">
              <span>API service</span>
              <strong className="metric-date">
                {data.status === "ok" ? "Operational" : data.status}
              </strong>
              <span className="metric-caption">
                Django {data.django} · Python {data.python}
              </span>
            </div>
            <div className="metric-card">
              <span>Queued events</span>
              <strong>
                {data.queue
                  .filter((item) => item.status === "pending")
                  .reduce((sum, item) => sum + item.count, 0)}
              </strong>
              <span className="metric-caption">Durable delivery queue</span>
            </div>
            <div className="metric-card">
              <span>Failed deliveries</span>
              <strong>
                {data.queue
                  .filter((item) => item.status === "failed")
                  .reduce((sum, item) => sum + item.count, 0)}
              </strong>
              <span className="metric-caption">
                Review configuration before retrying
              </span>
            </div>
          </div>
          <section className="integration-grid">
            {Object.entries(data.integrations).map(([key, integration]) => (
              <article className="panel integration-card" key={key}>
                <div className="integration-card-title">
                  <span className={`integration-logo integration-${key}`}>
                    {key === "meta" ? "∞" : "G"}
                  </span>
                  <div>
                    <h2>
                      {key === "meta"
                        ? "Meta Lead Ads"
                        : "Google Ads lead forms"}
                    </h2>
                    <span
                      className={`integration-state ${integration.configured ? "configured" : ""}`}
                    >
                      {integration.configured ? (
                        <CircleCheck size={14} />
                      ) : (
                        <CircleDashed size={14} />
                      )}
                      {integration.configured
                        ? "Configured · verify with a test lead"
                        : "Setup required"}
                    </span>
                  </div>
                </div>
                <p>
                  Website and advertising enquiries arrive in the same CRM, with
                  their original source and campaign IDs.
                </p>
                <span className="small-label">
                  Webhook endpoint on your API host
                </span>
                <code className="endpoint">{integration.webhook}</code>
                <h3>Connection requirements</h3>
                <ul>
                  {integration.requires.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <a
                  href={
                    key === "meta"
                      ? "https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-leadgen"
                      : "https://developers.google.com/google-ads/webhook/docs/overview"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-link"
                >
                  Provider setup documentation <ArrowUpRight size={15} />
                </a>
              </article>
            ))}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Lead delivery events</h2>
                <p>
                  Event metadata is shown here; student contact details and
                  credentials stay private.
                </p>
              </div>
            </div>
            {data.recent_events.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Provider</th>
                      <th>Status</th>
                      <th>Attempts</th>
                      <th>Result</th>
                      <th>Received</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent_events.map((event) => (
                      <tr key={event.id}>
                        <td>{event.provider}</td>
                        <td>
                          <span className="status-pill">{event.status}</span>
                        </td>
                        <td>{event.attempts}</td>
                        <td>{event.error_code || "—"}</td>
                        <td>{formatDate(event.created_at)}</td>
                        <td>
                          {event.status === "failed" &&
                            user.capabilities.includes(
                              "integrations.retry",
                            ) && (
                              <button
                                className="text-link"
                                onClick={() => void retry(event.id)}
                              >
                                Retry delivery
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <h3>No delivery events received.</h3>
                <p>
                  Finish the provider setup, subscribe your lead forms, and send
                  a test lead.
                </p>
              </div>
            )}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>Recent system activity</h2>
            </div>
            <div className="audit-list">
              {data.audit.length ? (
                data.audit.map((item, index) => (
                  <div key={index}>
                    <span>
                      <strong>{item.actor__username || "System"}</strong> ·{" "}
                      {item.action.replaceAll(".", " ")}
                    </span>
                    <time>{formatDate(item.created_at)}</time>
                  </div>
                ))
              ) : (
                <p className="muted">No recorded activity yet.</p>
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}
