"use client";

import { BookOpen, Building2, Calculator, FileText, GraduationCap, House, Landmark, Layers, MapPin, Newspaper, Trophy } from "lucide-react";
import type { ContentCategorySummary } from "@/lib/types";
import styles from "./SeoWorkspace.module.css";

const icons = {
  blogs: Newspaper, colleges: Landmark, courses: GraduationCap,
  exams: FileText, locations: MapPin, scholarships: Trophy,
  accommodation: House, tools: Calculator, guides: BookOpen,
  website: Building2, collections: Layers, other: Layers,
};

export function ContentCategories({ summary, selected, onSelect }: {
  summary: ContentCategorySummary | null;
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <section className={styles.categories} aria-labelledby="content-category-heading">
      <div className={styles.categoryHeading}>
        <div>
          <h2 id="content-category-heading">Content categories</h2>
          <p>Choose the pages you want to work on.</p>
        </div>
        <button className="text-link" aria-pressed={selected === "all"} onClick={() => onSelect("all")}>
          All content{summary ? ` (${summary.total})` : ""}
        </button>
      </div>
      {summary ? (
        <nav className={styles.categoryGrid} aria-label="Content categories">
          {summary.categories.filter((category) => category.id !== "other" || category.total > 0).map((category) => {
            const Icon = icons[category.id as keyof typeof icons] || FileText;
            return (
              <button
                key={category.id}
                className={styles.category}
                aria-pressed={selected === category.id}
                aria-label={`${category.label} (${category.total} pages)`}
                title={category.description}
                onClick={() => onSelect(category.id)}
              >
                <span className={styles.categoryTop}><Icon size={19} aria-hidden="true" /><strong>{category.total}</strong></span>
                <span className={styles.categoryLabel}>{category.label}</span>
                <small>{category.published} published · {category.drafts} drafts</small>
              </button>
            );
          })}
        </nav>
      ) : <p role="status">Loading content categories…</p>}
    </section>
  );
}
