"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import type { Backlink } from "@/lib/marketing-types";
import type { Paginated } from "@/lib/types";
import { Modal } from "./Modal";
import styles from "./MarketingWorkspace.module.css";

const platforms = ["medium", "pinterest", "quora", "linkedin", "youtube", "other"];
const statuses = ["planned", "submitted", "live", "lost", "rejected"];
const titleCase = (value: string) => value[0].toUpperCase() + value.slice(1);

export function BacklinkWorkspace() {
  const [filters, setFilters] = useState({ platform: "", status: "", q: "", page: 1 });
  const [rows, setRows] = useState<Paginated<Backlink> | null>(null);
  const [summary, setSummary] = useState<{ total: number; by_status: { status: string; count: number }[] } | null>(null);
  const [editor, setEditor] = useState<Backlink | "new" | null>(null);
  const [deleting, setDeleting] = useState<Backlink | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [version, setVersion] = useState(0);
  const query = new URLSearchParams({ ...filters, page: String(filters.page) }).toString();
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setRows(null);
      Promise.all([
        api<Paginated<Backlink>>(`seo/backlinks/?${query}`, { signal: controller.signal }),
        api<typeof summary>(`seo/backlinks/summary/?${query}`, { signal: controller.signal }),
      ]).then(([rows, summary]) => { if (!controller.signal.aborted) { setRows(rows); setSummary(summary); setError(""); } })
        .catch((error) => { if (!controller.signal.aborted) setError(errorMessage(error)); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, version]);
  function filter(patch: Partial<typeof filters>) { setRows(null); setFilters((old) => ({ ...old, ...patch, page: 1 })); }
  const refresh = useCallback(() => { setFilters((old) => ({ ...old, page: 1 })); setVersion((v) => v + 1); }, []);
  async function remove() {
    if (!deleting) return;
    setPending(true);
    try { await api(`seo/backlinks/${deleting.id}/`, { method: "DELETE" }); setDeleting(null); setMessage("Backlink record deleted."); refresh(); }
    catch (error) { setError(errorMessage(error)); } finally { setPending(false); }
  }
  return <>
    <div className="workspace-heading"><div><span className="eyebrow">Off-page work</span><h1>Backlink tracker</h1><p>A shared record of placements, follow-ups and checks across platforms.</p></div><button className="button button-small" onClick={() => setEditor("new")}>Add backlink</button></div>
    <p className={styles.notice}>Statuses and check dates are maintained by your team. This tracker does not post to platforms or automatically verify links.</p>
    {error && <p role="alert" className="form-error">{error} <button className="text-link" onClick={refresh}>Retry</button></p>}
    {message && <p role="status" className="form-success">{message}</p>}
    {summary && <div className={styles.counts}><span><strong>{summary.total}</strong> matching records</span>{summary.by_status.map((item) => <span key={item.status}><strong>{item.count}</strong> {titleCase(item.status)}</span>)}</div>}
    <section className="panel">
      <div className={styles.toolbar}>
        <div><label htmlFor="backlink-search">Search backlinks</label><input id="backlink-search" type="search" value={filters.q} maxLength={150} onChange={(e) => filter({ q: e.target.value })} /></div>
        <div><label htmlFor="backlink-platform">Platform</label><select id="backlink-platform" value={filters.platform} onChange={(e) => filter({ platform: e.target.value })}><option value="">All platforms</option>{platforms.map((v) => <option key={v} value={v}>{titleCase(v)}</option>)}</select></div>
        <div><label htmlFor="backlink-filter-status">Backlink status</label><select id="backlink-filter-status" value={filters.status} onChange={(e) => filter({ status: e.target.value })}><option value="">All statuses</option>{statuses.map((v) => <option key={v} value={v}>{titleCase(v)}</option>)}</select></div>
        <a className="button button-outline button-small" href={`/api/seo/backlinks/export/?${query}`}>Export CSV</a>
      </div>
      <div className={styles.cards} aria-busy={!rows && !error}>
        {rows?.results.map((item) => <article className={styles.card} key={item.id}>
          <div className={styles.meta}><span>{titleCase(item.platform)}</span><span className="status-pill">{titleCase(item.status)}</span><span>{item.link_type}</span></div>
          <h2>{item.title}</h2><p>{item.campaign || "No campaign"}{item.anchor_text && ` · Anchor: ${item.anchor_text}`}</p>
          <p>Target: <a href={item.target_url} target="_blank" rel="noopener noreferrer">{item.target_url}</a></p>
          <p>{item.source_url ? <>Placement: <a href={item.source_url} target="_blank" rel="noopener noreferrer">Open placement ↗</a></> : "Placement URL not added"}</p>
          <p>Team check: {item.checked_on || "Not recorded"}</p>{item.notes && <p>{item.notes}</p>}
          <div className={styles.actions}><button className="text-link" onClick={() => setEditor(item)}>Edit</button><button className="text-link" onClick={() => setDeleting(item)}>Delete record</button></div>
        </article>)}
      </div>
      {rows?.count === 0 && <p role="status">No backlink records match these filters. Add your first placement or planned task.</p>}
      {!rows && !error && <p role="status">Loading backlinks…</p>}
      {rows && <div className={styles.pagination}><button className="button button-outline button-small" disabled={!rows.previous} onClick={() => setFilters((v) => ({ ...v, page: v.page - 1 }))}>Previous</button><span>Page {filters.page}</span><button className="button button-outline button-small" disabled={!rows.next} onClick={() => setFilters((v) => ({ ...v, page: v.page + 1 }))}>Next</button></div>}
    </section>
    {editor && <BacklinkEditor item={editor === "new" ? null : editor} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); setMessage("Backlink saved."); refresh(); }} />}
    {deleting && <Modal title="Delete backlink record?" onClose={() => { if (!pending) setDeleting(null); }}><p>Delete <strong>{deleting.title}</strong> from this tracker? The external placement will remain on its platform.</p>{error && <p className="form-error" role="alert">{error}</p>}<div className={styles.actions}><button className="button button-outline" disabled={pending} onClick={() => setDeleting(null)}>Cancel</button><button className="button" disabled={pending} onClick={() => void remove()}>{pending ? "Deleting…" : "Delete record"}</button></div></Modal>}
  </>;
}

function BacklinkEditor({ item, onClose, onSaved }: { item: Backlink | null; onClose: () => void; onSaved: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());
    try { await api(item ? `seo/backlinks/${item.id}/` : "seo/backlinks/", { method: item ? "PATCH" : "POST", body: JSON.stringify({ ...data, checked_on: data.checked_on || null }) }); onSaved(); }
    catch (error) { setError(errorMessage(error)); } finally { setPending(false); }
  }
  return <Modal title={item ? "Edit backlink" : "Add backlink"} onClose={() => { if (!pending) onClose(); }} wide><form onSubmit={save}>
    <label>Task / article title<input name="title" required maxLength={200} defaultValue={item?.title} /></label>
    <div className="form-grid">
      <div className={styles.field}><label htmlFor="placement-platform">Platform</label><select id="placement-platform" name="platform" defaultValue={item?.platform || "medium"}>{platforms.map((v) => <option key={v} value={v}>{titleCase(v)}</option>)}</select></div>
      <div className={styles.field}><label htmlFor="placement-status">Status</label><select id="placement-status" name="status" defaultValue={item?.status || "planned"}>{statuses.map((v) => <option key={v} value={v}>{titleCase(v)}</option>)}</select></div>
    </div>
    <label>Aao College target URL<input name="target_url" type="url" required maxLength={1000} placeholder="https://aaocollege.com/admission-guides" defaultValue={item?.target_url} /></label>
    <label>Placement URL<input name="source_url" type="url" maxLength={1000} placeholder="https://medium.com/@your-team/article" defaultValue={item?.source_url} /></label>
    <div className="form-grid"><label>Anchor text<input name="anchor_text" maxLength={250} defaultValue={item?.anchor_text} /></label><label>Campaign<input name="campaign" maxLength={150} defaultValue={item?.campaign} /></label></div>
    <div className="form-grid"><div className={styles.field}><label htmlFor="placement-link-type">Link type</label><select id="placement-link-type" name="link_type" defaultValue={item?.link_type || "unknown"}>{["unknown", "follow", "nofollow", "ugc", "sponsored"].map((v) => <option key={v} value={v}>{titleCase(v)}</option>)}</select></div><label>Last checked by team<input name="checked_on" type="date" defaultValue={item?.checked_on || ""} /></label></div>
    <label>Notes<textarea name="notes" rows={3} maxLength={5000} defaultValue={item?.notes} /></label>
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className="button" disabled={pending}>{pending ? "Saving…" : "Save backlink"}</button>
  </form></Modal>;
}
