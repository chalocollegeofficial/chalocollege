"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { Paginated } from "@/lib/types";
import { useWorkspace } from "./WorkspaceProvider";

interface Submission {
  id: string;
  kind: string;
  author_name: string;
  source_page: string;
  payload: Record<string, string | number>;
  created_at: string;
}
export function ModerationQueue() {
  const { user } = useWorkspace();
  const [items, setItems] = useState<Submission[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const data = await api<Paginated<Submission>>("cms/submissions/");
    setItems(data.results);
  }, []);
  useEffect(() => {
    api<Paginated<Submission>>("cms/submissions/")
      .then((data) => setItems(data.results))
      .catch((error) => setError(errorMessage(error)));
  }, []);
  async function moderate(id: string, status: string) {
    try {
      await api(`cms/submissions/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  return (
    <section className="panel moderation-queue">
      <div className="panel-heading">
        <div>
          <h2>Community submissions</h2>
          <p>
            Review property registrations, college reviews, and article
            comments.
          </p>
        </div>
        <span className="status-pill">{items.length} pending</span>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {items.length ? (
        items.map((item) => (
          <article key={item.id}>
            <span className="eyebrow">
              {item.kind} · {item.author_name}
            </span>
            <p className="small-note">{item.source_page}</p>
            {Object.entries(item.payload).map(([key, value]) => (
              <p key={key}>
                <strong>{key.replaceAll("_", " ")}:</strong> {String(value)}
              </p>
            ))}
            {user.capabilities.includes("content.publish") && (
              <div className="toolbar-actions">
                <button
                  className="button button-small"
                  onClick={() => void moderate(item.id, "approved")}
                >
                  Approve
                </button>
                <button
                  className="button button-small button-outline"
                  onClick={() => void moderate(item.id, "rejected")}
                >
                  Reject
                </button>
              </div>
            )}
          </article>
        ))
      ) : (
        <p className="small-note">Nothing awaiting review.</p>
      )}
    </section>
  );
}
