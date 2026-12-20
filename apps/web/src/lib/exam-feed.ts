import "server-only";
import { getActiveExamUpdates, type ExamUpdate } from "./exam-updates";

export async function getLiveExamUpdates() {
  const backend = process.env.API_INTERNAL_URL || "http://127.0.0.1:8000";
  try {
    const response = await fetch(`${backend}/api/v1/public/exam-updates/`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      const feed = (await response.json()) as {
        items: ExamUpdate[];
        lastSyncedAt: string | null;
      };
      if (Array.isArray(feed.items) && feed.items.length) {
        return { notices: feed.items, syncedAt: feed.lastSyncedAt };
      }
    }
  } catch {
    // A feed outage must not prevent the public website from rendering.
  }
  return { notices: getActiveExamUpdates(), syncedAt: null };
}
