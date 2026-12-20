"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Search,
  Building2,
  BookOpen,
  MapPin,
} from "lucide-react";
import type { PageSummary } from "@/lib/types";

export function CatalogBrowser({
  pages,
  kind,
}: {
  pages: PageSummary[];
  kind: string;
}) {
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(pages.length);
  const filtered = useMemo(
    () =>
      pages.filter((page) =>
        `${page.heading} ${page.description}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [pages, search],
  );
  const Icon = kind === "blog" ? BookOpen : kind === "pg" ? MapPin : Building2;
  return (
    <section className="catalog-section">
      <div className="catalog-toolbar">
        <span>
          {filtered.length}{" "}
          {kind === "blog"
            ? "resources"
            : kind === "pg"
              ? "accommodation options"
              : "colleges"}{" "}
          to explore
        </span>
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            aria-label={`Search ${kind}`}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setVisible(pages.length);
            }}
            placeholder="Search by name, course, or location"
            type="search"
          />
        </label>
      </div>
      <div className="catalog-grid">
        {filtered.slice(0, visible).map((page) => (
          <article className="catalog-card" key={page.path}>
            <div className="catalog-card-top">
              <span className="catalog-icon">
                <Icon size={23} aria-hidden="true" />
              </span>
              <span className="eyebrow">
                {kind === "blog"
                  ? "Admission resources"
                  : kind === "pg"
                    ? "Student living"
                    : "Explore your options"}
              </span>
            </div>
            <h2>
              <Link href={page.path}>{page.heading}</Link>
            </h2>
            <p>{page.description}</p>
            <Link href={page.path} className="card-link">
              {kind === "blog" ? "Read the guide" : "Explore details"}
              <ArrowUpRight size={17} />
            </Link>
          </article>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty-state">
          <Search size={30} />
          <h2>No matches yet</h2>
          <p>Try a different name, course, or location.</p>
        </div>
      )}
      {filtered.length > visible && (
        <button
          className="button button-outline load-more"
          onClick={() => setVisible((value) => value + 18)}
        >
          Show more results
        </button>
      )}
    </section>
  );
}
