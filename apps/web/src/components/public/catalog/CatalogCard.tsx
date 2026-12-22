import Link from "next/link";
import { ArrowUpRight, BookOpen, Building2, MapPin } from "lucide-react";
import type { PageSummary } from "@/lib/types";
import { ContentImage } from "../ContentImage";
import styles from "./Catalog.module.css";

export function publicationDate(value?: string) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "";
  return new Date(value).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "UTC" });
}

export function CatalogCard({ page, kind, featured = false, hidden = false }: { page: PageSummary; kind: string; featured?: boolean; hidden?: boolean }) {
  const blog = kind === "blog";
  const date = publicationDate(page.published_at);
  const Icon = blog ? BookOpen : kind === "pg" ? MapPin : Building2;
  return <article className={`${styles.card} ${featured ? styles.featured : ""}`} hidden={hidden} data-catalog-card>
    <Link href={page.path} className={styles.imageLink} tabIndex={-1} aria-hidden="true">
      {page.image_url ? <ContentImage src={page.image_url} alt={blog ? page.image_alt || `Cover image for ${page.heading}` : `${page.heading} campus`} sizes={featured ? "(min-width: 900px) 58vw, 92vw" : "(min-width: 1100px) 30vw, (min-width: 600px) 45vw, 92vw"} className={styles.cover} contain={blog && page.image_url.includes("/blog-images/")} /> : <div className={styles.noImage}><Icon size={36} aria-hidden="true" /><span>{blog ? "Aao College journal" : "Campus photo not yet added"}</span></div>}
    </Link>
    <div className={styles.cardBody}>
      <div className={styles.cardMeta}><span>{blog ? page.category || "Student guides" : page.college_type || "College profile"}</span>{blog && date && <time dateTime={page.published_at}>{date}</time>}</div>
      <h2><Link href={page.path}>{page.heading}</Link></h2>
      {!blog && page.city && <p className={styles.location}><MapPin size={15} aria-hidden="true" />{[page.city, page.state].filter(Boolean).join(", ")}</p>}
      <p className={styles.excerpt}>{page.description}</p>
      <div className={styles.cardBottom}>{blog && <span>{page.reading_minutes || 1} min read</span>}<Link href={page.path}>{blog ? "Read the story" : "View college"}<ArrowUpRight size={18} aria-hidden="true" /></Link></div>
    </div>
  </article>;
}
