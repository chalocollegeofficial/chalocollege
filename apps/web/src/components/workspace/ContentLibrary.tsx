"use client";

import { ArrowUpRight, Search } from "lucide-react";
import type { ContentPage, Paginated, SeoReport } from "@/lib/types";
import { contentTypeLabel } from "./content-types";
import styles from "./SeoWorkspace.module.css";

export function ContentLibrary({ content, report, label, description, loading, search, status, page, canEdit, onSearch, onStatus, onPage, onEdit, onDelete, onRestore, pending }: {
  content: Paginated<ContentPage> | null;
  report: SeoReport | null;
  label: string;
  description: string;
  loading: boolean;
  search: string;
  status: string;
  page: number;
  canEdit: boolean;
  onSearch: (value: string) => void;
  onStatus: (value: string) => void;
  onPage: (value: number) => void;
  onEdit: (value: ContentPage) => void;
  onDelete?: (value: ContentPage) => void;
  onRestore?: (value: ContentPage) => void;
  pending?: boolean;
}) {
  const issuesById = new Map(report?.pages.map((item) => [item.id, item.issues]));
  return (
    <section className="panel" aria-busy={loading}>
      <div className={styles.libraryHeading}>
        <div>
          <h2>{label}</h2>
          <p>{description}</p>
          <p role="status">{loading ? "Loading pages…" : content ? `${content.count} matching pages` : "Unable to load pages."}</p>
        </div>
        <div className={styles.filters}>
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              maxLength={150}
              aria-label="Search content"
              placeholder="Search this category by title or URL"
              value={search}
              onChange={(event) => onSearch(event.target.value)}
            />
          </label>
          <div>
            <label htmlFor="content-publication-status">Publication status</label>
            <select id="content-publication-status" value={status} onChange={(event) => onStatus(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
            </select>
          </div>
        </div>
      </div>
      {!loading && content?.results.length ? <div className="table-scroll">
        <table aria-label={label}>
          <thead>
            <tr><th>Page</th><th>Content type</th><th>Status</th><th>Review</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {content.results.map((item) => {
              const issues = issuesById.get(item.id);
              return (
                <tr key={item.id}>
                  <td><strong className="cell-ellipsis">{item.heading}</strong><small>{item.canonical_path || item.path}</small></td>
                  <td>{contentTypeLabel(item.kind)}</td>
                  <td><span className={`status-pill ${item.published ? "is-published" : ""}`}>{item.published ? "Published" : "Draft"}</span></td>
                  <td>
                    <span className="small-note">{!issues ? "SEO report unavailable" : issues.length ? `${issues.length} checks to review` : "Checks complete"}</span>
                    {!!issues?.length && <details className="issue-details"><summary>View checks</summary><ul>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></details>}
                  </td>
                  <td>
                    <div className="row-actions">
                      {canEdit && <button className="text-link" onClick={() => onEdit(item)}>Edit</button>}
                      {onDelete && <button className="text-link" onClick={() => onDelete(item)}>Trash</button>}
                      {onRestore && <button className="text-link" disabled={pending} onClick={() => onRestore(item)}>Restore draft</button>}
                      {!item.deleted_at && <a className="text-link" href={item.canonical_path || item.path} target="_blank" rel="noreferrer" aria-label={`View ${item.heading}`}><ArrowUpRight size={16} /></a>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div> : <p role="status" className={styles.empty}>{loading ? "Loading pages…" : content ? "No pages match this category and these filters." : "Pages could not be loaded."}</p>}
      {content && <div className="pagination">
        <span>Page {page}</span>
        <div>
          <button className="button button-outline button-small" disabled={loading || !content.previous} onClick={() => onPage(page - 1)}>Previous</button>
          <button className="button button-outline button-small" disabled={loading || !content.next} onClick={() => onPage(page + 1)}>Next</button>
        </div>
      </div>}
    </section>
  );
}
