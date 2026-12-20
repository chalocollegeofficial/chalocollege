"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import type { PageSummary } from "@/lib/types";
import { CatalogCard } from "./catalog/CatalogCard";
import styles from "./catalog/Catalog.module.css";

const PAGE_SIZE = 9;

export function CatalogBrowser({ pages, kind }: { pages: PageSummary[]; kind: string }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [pageNumber, setPageNumber] = useState(1);
  const blog = kind === "blog";
  const categories = [...new Set(pages.map(page => page.category).filter((value): value is string => !!value))].sort();
  const filtered = useMemo(() => pages.filter(page => (!category || page.category === category) && `${page.heading} ${page.description} ${page.city || ""} ${page.category || ""}`.toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => blog ? (Date.parse(b.published_at || "") || 0) - (Date.parse(a.published_at || "") || 0) : a.heading.localeCompare(b.heading)), [pages, search, category, blog]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(pageNumber, totalPages);
  return <section className={styles.catalog} aria-label={blog ? "Admission stories and guides" : "College directory"}>
    <div className={styles.toolbar}>
      <div><span className={styles.eyebrow}>{blog ? "THE AAO COLLEGE JOURNAL" : "YOUR NEXT CHAPTER"}</span><p aria-live="polite">{filtered.length} {blog ? "stories & guides" : kind === "pg" ? "places to stay" : "college profiles"}</p></div>
      <label className={styles.search}><Search size={18} aria-hidden="true" /><input type="search" aria-label={blog ? "Search articles" : "Search colleges"} placeholder={blog ? "Search a topic, exam or question" : "Search a college, course or city"} value={search} onChange={event => { setSearch(event.target.value); setPageNumber(1); }} /></label>
    </div>
    {blog && <div className={styles.filters} aria-label="Article categories"><button type="button" aria-pressed={!category} onClick={() => { setCategory(""); setPageNumber(1); }}>All stories <span>{pages.length}</span></button>{categories.map(value => <button type="button" key={value} aria-pressed={category === value} onClick={() => { setCategory(value); setPageNumber(1); }}>{value}<span>{pages.filter(page => page.category === value).length}</span></button>)}</div>}
    {filtered.length ? <div className={styles.grid}>{filtered.map((page, index) => <CatalogCard key={page.path} page={page} kind={kind} featured={blog && index === 0} hidden={index < (current - 1) * PAGE_SIZE || index >= current * PAGE_SIZE} />)}</div> : <div className={styles.empty}><Search size={28} aria-hidden="true" /><h2>No matching {blog ? "stories" : "colleges"}</h2><p>Try a different name, topic or location.</p><button type="button" onClick={() => { setSearch(""); setCategory(""); setPageNumber(1); }}>Clear filters</button></div>}
    {totalPages > 1 && <nav className={styles.pagination} aria-label={blog ? "Article pages" : "College pages"}><button type="button" disabled={current === 1} onClick={() => setPageNumber(current - 1)}><ArrowLeft size={17} aria-hidden="true" />Previous</button><span aria-live="polite">Page {current} of {totalPages}</span><button type="button" disabled={current === totalPages} onClick={() => setPageNumber(current + 1)}>Next<ArrowRight size={17} aria-hidden="true" /></button></nav>}
    <noscript><style>{`.${styles.card}[hidden]{display:flex!important}.${styles.pagination},.${styles.filters},.${styles.search}{display:none!important}`}</style></noscript>
  </section>;
}
