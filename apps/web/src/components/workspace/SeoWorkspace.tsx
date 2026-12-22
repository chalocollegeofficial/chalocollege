"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, FileText, Plus, Search } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { ContentPage, Paginated, SeoReport } from "@/lib/types";
import { useWorkspace } from "./WorkspaceProvider";
import { PageEditor } from "./PageEditor";
import { ModerationQueue } from "./ModerationQueue";

export function SeoWorkspace() {
  const { user } = useWorkspace();
  const [report, setReport] = useState<SeoReport | null>(null);
  const [content, setContent] = useState<Paginated<ContentPage> | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<ContentPage | "new" | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const [content, report] = await Promise.all([
        user.capabilities.includes("content.view")
          ? api<Paginated<ContentPage>>(
              `cms/pages/?q=${encodeURIComponent(search)}&page=${page}`,
            )
          : null,
        user.capabilities.includes("seo.view")
          ? api<SeoReport>("seo/report/")
          : null,
      ]);
      setContent(content);
      setReport(report);
      setError("");
    } catch (error) {
      setError(errorMessage(error));
    }
  }, [user.capabilities, search, page]);
  useEffect(() => {
    const timeout = setTimeout(() => {
      void load();
    }, 200);
    return () => clearTimeout(timeout);
  }, [load]);
  if (
    !user.capabilities.includes("content.view") &&
    !user.capabilities.includes("seo.view")
  )
    return (
      <section className="panel">
        <h1>SEO access is not assigned.</h1>
      </section>
    );
  return (
    <>
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">Useful content. Clear information.</span>
          <h1>Content & SEO</h1>
          <p>Manage public pages, editorial verification, and technical SEO.</p>
        </div>
        {user.capabilities.includes("content.edit") && (
          <button
            className="button button-small"
            onClick={() => setEditor("new")}
          >
            <Plus size={16} />
            Create page
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {report && (
        <>
          <div className="metric-grid">
            <div className="metric-card">
              <span>Public content pages</span>
              <strong>{report.total}</strong>
              <span className="metric-caption">Canonical URLs with legacy redirects</span>
            </div>
            <div className="metric-card">
              <span>Needs editorial attention</span>
              <strong>{report.needs_review}</strong>
              <span className="metric-caption">
                Sources, verification, or content checks
              </span>
            </div>
            <div className="metric-card">
              <span>Search guidance checked</span>
              <strong className="metric-date">{report.guidance_checked}</strong>
              <a
                href="https://developers.google.com/search/updates"
                target="_blank"
                rel="noreferrer"
              >
                Google documentation <ArrowUpRight size={14} />
              </a>
            </div>
          </div>
          <div className="notice">
            <FileText size={19} />
            <p>
              {report.faq_note} Technical checks help identify issues; they are
              not a ranking score.
            </p>
          </div>
        </>
      )}
      {content && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Page library</h2>
              <p>{content.count} pages</p>
            </div>
            <label className="search-field">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search content"
                placeholder="Find a page or URL"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Page</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Review</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {content.results.map((item) => {
                  const issues =
                    report?.pages.find((page) => page.id === item.id)?.issues ||
                    [];
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong className="cell-ellipsis">
                          {item.heading}
                        </strong>
                        <small>{item.canonical_path || item.path}</small>
                      </td>
                      <td>{item.kind}</td>
                      <td>
                        <span
                          className={`status-pill ${item.published ? "is-published" : ""}`}
                        >
                          {item.published ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td>
                        <span className="small-note">
                          {issues.length
                            ? `${issues.length} checks to review`
                            : "Checks complete"}
                        </span>
                        {!!issues.length && (
                          <details className="issue-details">
                            <summary>View checks</summary>
                            <ul>
                              {issues.map((issue) => (
                                <li key={issue}>{issue}</li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          {user.capabilities.includes("content.edit") && (
                            <button
                              className="text-link"
                              onClick={() => setEditor(item)}
                            >
                              Edit
                            </button>
                          )}
                          <a
                            className="text-link"
                            href={item.canonical_path || item.path}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`View ${item.heading}`}
                          >
                            <ArrowUpRight size={16} />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <span>Page {page}</span>
            <div>
              <button
                className="button button-outline button-small"
                disabled={!content.previous}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </button>
              <button
                className="button button-outline button-small"
                disabled={!content.next}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}
      {user.capabilities.includes("content.edit") && <ModerationQueue />}
      {editor && (
        <PageEditor
          page={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={() => void load()}
        />
      )}
    </>
  );
}
