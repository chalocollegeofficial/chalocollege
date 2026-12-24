"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, formatDate } from "@/lib/api";
import type { Promotion } from "@/lib/marketing-types";
import type { ContentPage, Paginated } from "@/lib/types";
import { useWorkspace } from "./WorkspaceProvider";
import { Modal } from "./Modal";
import styles from "./MarketingWorkspace.module.css";

function localTime(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function state(item: Promotion) {
  if (!item.enabled) return "Disabled";
  if (item.ends_at && new Date(item.ends_at).getTime() <= Date.now()) return "Ended";
  if (item.starts_at && new Date(item.starts_at).getTime() > Date.now()) return "Scheduled";
  return "Enabled · destination must be published";
}

export function PromotionWorkspace() {
  const { user } = useWorkspace();
  const allowed = user.capabilities.includes("promotions.manage");
  const [rows, setRows] = useState<Paginated<Promotion> | null>(null);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [editor, setEditor] = useState<Promotion | "new" | null>(null);
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    api<Paginated<Promotion>>(`developer/promotions/?page=${page}`, { signal: controller.signal }).then((rows) => { if (!controller.signal.aborted) { setRows(rows); setError(""); } }).catch((error) => { if (!controller.signal.aborted) setError(errorMessage(error)); });
    return () => controller.abort();
  }, [allowed, page, version]);
  function refresh() { setRows(null); setPage(1); setVersion((v) => v + 1); }
  async function remove() {
    if (!deleting) return;
    setPending(true);
    try { await api(`developer/promotions/${deleting.id}/`, { method: "DELETE" }); setDeleting(null); setMessage("Promotion removed."); refresh(); }
    catch (error) { setError(errorMessage(error)); } finally { setPending(false); }
  }
  if (!allowed) return <section className="panel"><h1>Promotions are managed by developers.</h1></section>;
  return <>
    <div className="workspace-heading"><div><span className="eyebrow">Developer controls</span><h1>Sponsored placements</h1><p>Promote colleges, examinations and scholarships on the portal.</p></div><button className="button button-small" onClick={() => setEditor("new")}>Create promotion</button></div>
    <p className={styles.notice}>Placements are labelled Sponsored. Set the actual organizer and a valid destination. This does not purchase Google or Meta ads.</p>
    {error && <p className="form-error" role="alert">{error} <button className="text-link" onClick={refresh}>Retry</button></p>}{message && <p className="form-success" role="status">{message}</p>}
    <div className={styles.cards}>
      {rows?.results.map((item) => <article key={item.id} className={styles.card}>
        <div className={styles.meta}><span className="status-pill">Sponsored</span><span>{item.kind}</span><span>{state(item)}</span></div><h2>{item.title}</h2><p>{item.description}</p><p>Organizer: {item.organizer} ({item.organizer_type === "own" ? "Aao College" : "External"})</p><p>Placement: {item.placement} · Priority: {item.priority}</p><p>Destination: {item.target_label || item.destination_url}</p><p>Starts: {item.starts_at ? formatDate(item.starts_at) : "Immediately when enabled"}<br />Ends: {item.ends_at ? formatDate(item.ends_at) : "No end time"}</p>
        <div className={styles.actions}><button className="text-link" onClick={() => setEditor(item)}>Edit promotion</button><button className="text-link" onClick={() => setDeleting(item)}>Delete promotion</button></div>
      </article>)}
    </div>
    {!rows && !error && <p role="status">Loading promotions…</p>}{rows?.count === 0 && <section className="panel"><h2>No promotions yet</h2><p>Create a placement and enable it when its details and destination are ready.</p></section>}
    {rows && <div className={styles.pagination}><button className="button button-outline button-small" disabled={!rows.previous} onClick={() => { setRows(null); setPage((v) => v - 1); }}>Previous</button><span>Page {page} · {rows.count} promotions</span><button className="button button-outline button-small" disabled={!rows.next} onClick={() => { setRows(null); setPage((v) => v + 1); }}>Next</button></div>}
    {editor && <PromotionEditor item={editor === "new" ? null : editor} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); setMessage("Promotion saved."); refresh(); }} />}
    {deleting && <Modal title="Delete promotion?" onClose={() => { if (!pending) setDeleting(null); }}><p>Remove <strong>{deleting.title}</strong> and its sponsored placement from the portal?</p>{error && <p role="alert" className="form-error">{error}</p>}<div className={styles.actions}><button className="button button-outline" disabled={pending} onClick={() => setDeleting(null)}>Cancel</button><button className="button" disabled={pending} onClick={() => void remove()}>{pending ? "Deleting…" : "Delete promotion"}</button></div></Modal>}
  </>;
}

function PromotionEditor({ item, onClose, onSaved }: { item: Promotion | null; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState(item?.kind || "college");
  const [destination, setDestination] = useState(item?.destination_url ? "external" : "portal");
  const [target, setTarget] = useState(String(item?.target_page || ""));
  const [search, setSearch] = useState("");
  const [targets, setTargets] = useState<ContentPage[]>([]);
  const [organizer, setOrganizer] = useState(item?.organizer_type || "external");
  const [organizerName, setOrganizerName] = useState(item?.organizer_type === "own" ? "" : item?.organizer || "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ workspace: "marketing", kind, q: search, status: "published" });
      api<Paginated<ContentPage>>(`cms/pages/?${query}`, { signal: controller.signal }).then((rows) => { if (!controller.signal.aborted) { setTargets(rows.results); setLookupError(""); } }).catch((e) => { if (!controller.signal.aborted) setLookupError(errorMessage(e)); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [kind, search]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());
    try {
      const payload = { ...data, kind, target_page: destination === "portal" ? Number(target) || null : null, destination_url: destination === "external" ? data.destination_url : "", organizer_type: organizer, organizer: organizer === "own" ? "Aao College" : data.organizer, priority: Number(data.priority), enabled: form.get("enabled") === "on", starts_at: data.starts_at ? new Date(String(data.starts_at)).toISOString() : null, ends_at: data.ends_at ? new Date(String(data.ends_at)).toISOString() : null };
      await api(item ? `developer/promotions/${item.id}/` : "developer/promotions/", { method: item ? "PATCH" : "POST", body: JSON.stringify(payload) }); onSaved();
    } catch (error) { setError(errorMessage(error)); } finally { setPending(false); }
  }
  return <Modal title={item ? "Edit promotion" : "Create promotion"} onClose={() => { if (!pending) onClose(); }} wide><form onSubmit={save}>
    <div className="form-grid"><div className={styles.field}><label htmlFor="promotion-kind">Promotion type</label><select id="promotion-kind" value={kind} onChange={(e) => { setKind(e.target.value); setTarget(""); }}>{["college", "exam", "scholarship"].map((v) => <option key={v} value={v}>{v[0].toUpperCase() + v.slice(1)}</option>)}</select></div><div className={styles.field}><label htmlFor="promotion-placement">Show on</label><select id="promotion-placement" name="placement" defaultValue={item?.placement || "home"}>{["home", "colleges", "exams", "scholarships", "all"].map((v) => <option key={v} value={v}>{v === "all" ? "All supported placements" : v[0].toUpperCase() + v.slice(1)}</option>)}</select></div></div>
    <label>Promotion title<input name="title" required maxLength={150} defaultValue={item?.title} /></label><label>Description<textarea name="description" required maxLength={350} rows={3} defaultValue={item?.description} /></label>
    <div className={styles.field}><label htmlFor="promotion-destination-type">Destination type</label><select id="promotion-destination-type" value={destination} onChange={(e) => setDestination(e.target.value)}><option value="portal">Aao College portal page</option><option value="external">External website</option></select></div>
    {destination === "portal" ? <><label>Find destination<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search published pages by title" maxLength={150} /></label><div className={styles.field}><label htmlFor="promotion-target">Destination page</label><select id="promotion-target" required value={target} onChange={(e) => setTarget(e.target.value)}><option value="">Select a published page</option>{target && !targets.some((p) => String(p.id) === target) && <option value={target}>{item?.target_label || `Selected record ${target}`}</option>}{targets.map((p) => <option key={p.id} value={p.id}>{p.heading}</option>)}</select></div>{lookupError && <p role="alert" className="form-error">{lookupError}</p>}</> : <label>External destination URL<input type="url" name="destination_url" required maxLength={1000} placeholder="https://organizer.example/apply" defaultValue={item?.destination_url} /></label>}
    <div className="form-grid"><div className={styles.field}><label htmlFor="promotion-organizer-type">Conducted / promoted by</label><select id="promotion-organizer-type" value={organizer} onChange={(e) => setOrganizer(e.target.value)}><option value="external">External organization</option><option value="own">Aao College</option></select></div><label>Organizer name<input name="organizer" required maxLength={150} value={organizer === "own" ? "Aao College" : organizerName} onChange={(e) => setOrganizerName(e.target.value)} readOnly={organizer === "own"} /></label></div>
    <label>Image URL (optional)<input name="image_url" type="url" maxLength={1000} defaultValue={item?.image_url} /><small>A college placement can use its saved campus photo when this is empty.</small></label>
    <div className="form-grid"><label>Button label<input name="cta_label" maxLength={40} required defaultValue={item?.cta_label || "View details"} /></label><label>Priority<input name="priority" type="number" min={0} max={32767} defaultValue={item?.priority || 0} required /></label><label>Start time (your local time)<input type="datetime-local" name="starts_at" defaultValue={localTime(item?.starts_at)} /></label><label>End time (your local time)<input type="datetime-local" name="ends_at" defaultValue={localTime(item?.ends_at)} /></label></div>
    <label className="checkbox-label"><input type="checkbox" name="enabled" defaultChecked={item?.enabled || false} />Enable sponsored placement</label>
    <p className={styles.notice}>The public card always shows “Sponsored” and the organizer. A scheduled placement appears only within its time window and while its destination is published.</p>
    {error && <p role="alert" className="form-error">{error}</p>}<button className="button" disabled={pending}>{pending ? "Saving…" : "Save promotion"}</button>
  </form></Modal>;
}
