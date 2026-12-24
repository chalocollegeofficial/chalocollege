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
import styles from "./SeoWorkspace.module.css";

export function SeoWorkspace() {
  const { user } = useWorkspace();
  const [report, setReport] = useState<SeoReport | null>(null);
  const [content, setContent] = useState<Paginated<ContentPage> | null>(null);
  const [summary, setSummary] = useState<ContentCategorySummary | null>(null);
  const [filters, setFilters] = useState({ category: "blogs", search: "", status: "all", page: 1 });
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
  const load = useCallback(async () => {
    if (!canContent && !canReport) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const version = ++requestVersion.current;
    setLoading(true);
    const query = new URLSearchParams({ category: filters.category, q: filters.search, status: filters.status });
    const options = { signal: controller.signal };
    try {
      const [content, report, summary] = await Promise.all([
        canContent ? api<Paginated<ContentPage>>(`cms/pages/?${query}&page=${filters.page}`, options) : null,
        canReport ? api<SeoReport>(`seo/report/?${query}`, options) : null,
        api<ContentCategorySummary>("cms/pages/categories/", options),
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
  }, [canContent, canReport, filters]);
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
  if (!canContent && !canReport)
    return <section className="panel"><h1>SEO access is not assigned.</h1></section>;
  const category = summary?.categories.find((item) => item.id === filters.category);
  const label = filters.category === "all" ? "All content" : category?.label || "Blogs & articles";
  const description = filters.category === "all" ? "All content types, including general website pages." : category?.description || "Editorial articles and admission advice";
  const published = report?.pages.filter((item) => item.published).length || 0;
  return (
    <>
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">Your editorial workspace</span>
          <h1>Content & SEO</h1>
          <p>Manage blogs, college information and search checks by category.</p>
        </div>
        {canEdit && <button className="button button-small" onClick={() => setEditor("new")}><Plus size={16} />Create page</button>}
      </div>
      {error && <p role="alert" className="form-error">{error} <button className="text-link" onClick={() => void load()}>Retry</button></p>}
      {message && <p role="status" className="form-success">{message}</p>}
      <ContentCategories summary={summary} selected={filters.category} onSelect={(category) => {
        if (category !== filters.category) changeFilters({ category, search: "", status: "all" });
      }} />
      {canReport && <div className="metric-grid">
        <div className="metric-card"><span>Pages in this selection</span><strong>{loading ? "…" : report?.total ?? "—"}</strong><span className="metric-caption">{label}</span></div>
        <div className="metric-card"><span>Needs editorial attention</span><strong>{loading ? "…" : report?.needs_review ?? "—"}</strong><span className="metric-caption">Sources, metadata and content checks</span></div>
        <div className="metric-card"><span>Published / drafts</span><strong>{loading ? "…" : report ? `${published} / ${report.total - published}` : "—"}</strong><span className="metric-caption">In the current category and filters</span></div>
      </div>}
      {canContent && <ContentLibrary content={content} report={report} label={label} description={description} loading={loading} search={filters.search} status={filters.status} page={filters.page} canEdit={canEdit} onSearch={(search) => changeFilters({ search })} onStatus={(status) => changeFilters({ status })} onPage={(page) => changeFilters({ page })} onEdit={setEditor} />}
      {report && <details className={styles.notes}>
        <summary>About the editorial checks</summary>
        <p>{report.faq_note} These checks identify review work; they are not a ranking score.</p>
        <a href="https://developers.google.com/search/updates" target="_blank" rel="noreferrer">Google documentation <ArrowUpRight size={14} /></a>
        <p>Documentation review recorded: {report.guidance_checked}</p>
      </details>}
      {canEdit && <section className={styles.moderation}>
        <button className="button button-outline button-small" aria-expanded={moderationOpen} aria-controls="community-submissions" onClick={() => setModerationOpen((open) => !open)}>{moderationOpen ? "Hide" : "Show"} community submissions</button>
        {moderationOpen && <div id="community-submissions"><ModerationQueue /></div>}
      </section>}
      {editor && <PageEditor page={editor === "new" ? null : editor} initialKind={category?.create_kind || "blog"} onClose={() => setEditor(null)} onSaved={(saved) => {
        setMessage("Page saved.");
        if (filters.category !== "all" && saved.cms_category && saved.cms_category !== filters.category) {
          changeFilters({ category: saved.cms_category, search: "", status: "all" });
        } else void load();
      }} />}
    </>
  );
}
