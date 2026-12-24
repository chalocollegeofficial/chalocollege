"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { ContentCategorySummary, ContentPage, Paginated, SeoReport } from "@/lib/types";
import { useWorkspace } from "./WorkspaceProvider";
import { PageEditor } from "./PageEditor";
import { ModerationQueue } from "./ModerationQueue";
import { ContentCategories } from "./ContentCategories";
import { ContentLibrary } from "./ContentLibrary";
import { CONTENT_TYPES } from "./content-types";
import { Modal } from "./Modal";
import styles from "./SeoWorkspace.module.css";

export function ContentWorkspace({ mode = "seo" }: { mode?: "seo" | "marketing" }) {
  const { user } = useWorkspace();
  const [report, setReport] = useState<SeoReport | null>(null);
  const [content, setContent] = useState<Paginated<ContentPage> | null>(null);
  const [summary, setSummary] = useState<ContentCategorySummary | null>(null);
  const [filters, setFilters] = useState({ category: mode === "seo" ? "blogs" : "colleges", search: "", status: "all", page: 1, trash: false });
  const [deleting, setDeleting] = useState<ContentPage | null>(null);
  const [pending, setPending] = useState(false);
  const [editor, setEditor] = useState<ContentPage | "new" | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [moderationOpen, setModerationOpen] = useState(false);
  const requestVersion = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  const canContent = user.capabilities.includes("content.view");
  const canReport = user.capabilities.includes("seo.view");
  const canEdit = user.capabilities.includes("content.edit");
  const canDelete = user.capabilities.includes("content.delete");
  const allowed = mode === "seo" ? user.role !== "digital_marketing" : ["admin", "developer", "digital_marketing"].includes(user.role);
  const load = useCallback(async () => {
    if (!allowed || (!canContent && !canReport)) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const version = ++requestVersion.current;
    setLoading(true);
    const query = new URLSearchParams({ workspace: mode, category: filters.category, q: filters.search, status: filters.status, trash: String(filters.trash) });
    const options = { signal: controller.signal };
    try {
      const [content, report, summary] = await Promise.all([
        canContent ? api<Paginated<ContentPage>>(`cms/pages/?${query}&page=${filters.page}`, options) : null,
        canReport ? api<SeoReport>(`seo/report/?${query}`, options) : null,
        api<ContentCategorySummary>(`cms/pages/categories/?workspace=${mode}&trash=${filters.trash}`, options),
      ]);
      if (controller.signal.aborted || version !== requestVersion.current) return;
      setContent(content);
      setReport(report);
      setSummary(summary);
      setError("");
    } catch (error) {
      if (!controller.signal.aborted && version === requestVersion.current) {
        setError(errorMessage(error));
        setContent(null);
        setReport(null);
      }
    } finally {
      if (!controller.signal.aborted && version === requestVersion.current) setLoading(false);
    }
  }, [allowed, canContent, canReport, filters, mode]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => { clearTimeout(timer); activeRequest.current?.abort(); };
  }, [load]);
  function changeFilters(patch: Partial<typeof filters>) {
    requestVersion.current += 1;
    activeRequest.current?.abort();
    setLoading(true);
    setFilters((current) => ({ ...current, page: 1, ...patch }));
  }
  async function lifecycle(item: ContentPage, restore = false) {
    setPending(true);
    try {
      await api(`cms/pages/${item.id}/${restore ? "restore/" : ""}?workspace=${mode}&trash=${filters.trash}`, { method: restore ? "POST" : "DELETE" });
      setDeleting(null);
      setMessage(restore ? "Restored as draft. Review before publishing." : "Page moved to trash.");
      if (filters.page !== 1) changeFilters({ page: 1 }); else await load();
    } catch (error) { setError(errorMessage(error)); } finally { setPending(false); }
  }
  if (!allowed || (!canContent && !canReport))
    return <section className="panel"><h1>This content workspace is not assigned.</h1></section>;
  const category = summary?.categories.find((item) => item.id === filters.category);
  const label = filters.category === "all" ? "All content" : category?.label || (mode === "seo" ? "Blogs & articles" : "Content library");
  const description = filters.category === "all" ? "All listing and website content in this workspace." : category?.description || (mode === "seo" ? "Editorial articles and admission advice" : "Listing and website information");
  const published = report?.pages.filter((item) => item.published).length || 0;
  return (
    <>
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">Your editorial workspace</span>
          <h1>{mode === "seo" ? "Blogs & articles" : "Digital Marketing"}</h1>
          <p>{mode === "seo" ? "Write, review and publish student-focused articles." : "Manage college, course, exam, location, scholarship and website information."}</p>
        </div>
        <div className="row-actions">{canDelete && <button className="button button-outline button-small" aria-pressed={filters.trash} onClick={() => changeFilters({ trash: !filters.trash, status: "all" })}>{filters.trash ? "Back to library" : "Trash"}</button>}
        {canEdit && !filters.trash && <button className="button button-small" onClick={() => setEditor("new")}><Plus size={16} />{mode === "seo" ? "Create article" : "Create page"}</button>}</div>
      </div>
      {error && <p role="alert" className="form-error">{error} <button className="text-link" onClick={() => void load()}>Retry</button></p>}
      {message && <p role="status" className="form-success">{message}</p>}
      {filters.trash && <p className="notice">Trash: removed from the public website. Restoring returns content to a draft.</p>}
      {mode === "marketing" && <ContentCategories summary={summary} selected={filters.category} onSelect={(category) => {
        if (category !== filters.category) changeFilters({ category, search: "", status: "all" });
      }} />}
      {canReport && <div className="metric-grid">
        <div className="metric-card"><span>Pages in this selection</span><strong>{loading ? "…" : report?.total ?? "—"}</strong><span className="metric-caption">{label}</span></div>
        <div className="metric-card"><span>Needs editorial attention</span><strong>{loading ? "…" : report?.needs_review ?? "—"}</strong><span className="metric-caption">Sources, metadata and content checks</span></div>
        <div className="metric-card"><span>Published / drafts</span><strong>{loading ? "…" : report ? `${published} / ${report.total - published}` : "—"}</strong><span className="metric-caption">In the current category and filters</span></div>
      </div>}
      {canContent && <ContentLibrary content={content} report={report} label={label} description={description} loading={loading} search={filters.search} status={filters.status} page={filters.page} canEdit={canEdit && !filters.trash} onSearch={(search) => changeFilters({ search })} onStatus={(status) => changeFilters({ status })} onPage={(page) => changeFilters({ page })} onEdit={setEditor} onDelete={canDelete && !filters.trash ? setDeleting : undefined} onRestore={canDelete && filters.trash ? (item) => void lifecycle(item, true) : undefined} pending={pending} />}
      {report && <details className={styles.notes}>
        <summary>About the editorial checks</summary>
        <p>{report.faq_note} These checks identify review work; they are not a ranking score.</p>
        <a href="https://developers.google.com/search/updates" target="_blank" rel="noreferrer">Google documentation <ArrowUpRight size={14} /></a>
        <p>Documentation review recorded: {report.guidance_checked}</p>
      </details>}
      {canEdit && mode === "marketing" && <section className={styles.moderation}>
        <button className="button button-outline button-small" aria-expanded={moderationOpen} aria-controls="community-submissions" onClick={() => setModerationOpen((open) => !open)}>{moderationOpen ? "Hide" : "Show"} community submissions</button>
        {moderationOpen && <div id="community-submissions"><ModerationQueue /></div>}
      </section>}
      {editor && <PageEditor page={editor === "new" ? null : editor} allowedKinds={Object.keys(CONTENT_TYPES).filter((kind) => mode === "seo" ? kind === "blog" : kind !== "blog")} initialKind={category?.create_kind || (mode === "seo" ? "blog" : "page")} onClose={() => setEditor(null)} onSaved={(saved) => {
        setMessage("Page saved.");
        if (filters.category !== "all" && saved.cms_category && saved.cms_category !== filters.category) {
          changeFilters({ category: saved.cms_category, search: "", status: "all" });
        } else void load();
      }} />}
      {deleting && <Modal title="Move page to trash?" onClose={() => { if (!pending) setDeleting(null); }}><p><strong>{deleting.heading}</strong> will be removed from the public website. You can restore it as a draft.</p>{deleting.kind === "college" && <p>Its campus-location and college-specific course records will also move to trash.</p>}{error && <p role="alert" className="form-error">{error}</p>}<div className="row-actions"><button className="button button-outline" disabled={pending} onClick={() => setDeleting(null)}>Cancel</button><button className="button" disabled={pending} onClick={() => void lifecycle(deleting)}>{pending ? "Moving…" : "Move to trash"}</button></div></Modal>}
    </>
  );
}
