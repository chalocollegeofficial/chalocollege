import type { PublicPromotion } from "@/lib/marketing-types";
import styles from "./SponsoredPlacements.module.css";

export async function SponsoredPlacements({ placement }: { placement: string }) {
  let items: PublicPromotion[] = [];
  try {
    const backend = process.env.API_INTERNAL_URL || "http://127.0.0.1:8000";
    const response = await fetch(`${backend}/api/v1/public/promotions/?placement=${encodeURIComponent(placement)}`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (response.ok) items = await response.json();
  } catch { /* Optional sponsored placements must not interrupt the page. */ }
  if (!items.length) return null;
  return <aside className={`container ${styles.section}`} aria-label="Sponsored opportunities"><div className={styles.heading}><h2>Opportunities to explore</h2><span>Sponsored placements</span></div><div className={styles.grid}>{items.map((item) => <article className={styles.card} key={item.id}>
    {/* Remote images can come from an organizer's own domain. */}
    {item.image_url && <img src={item.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />}
    <div className={styles.body}><div className={styles.labels}><span>Sponsored</span><span>{item.kind}</span></div><h3>{item.title}</h3><p>{item.description}</p><p className={styles.organizer}>{item.organizer_type === "own" ? "By Aao College" : `By ${item.organizer}`}</p><a href={item.href} rel="sponsored noopener noreferrer">{item.cta_label} <span aria-hidden="true">↗</span></a></div>
  </article>)}</div></aside>;
}
