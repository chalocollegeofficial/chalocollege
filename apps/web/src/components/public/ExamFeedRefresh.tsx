"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function ExamFeedRefresh() {
  const router = useRouter();
  useEffect(() => {
    let refreshedAt = Date.now();
    const refresh = () => {
      if (
        document.visibilityState !== "visible" ||
        Date.now() - refreshedAt < 300000
      )
        return;
      refreshedAt = Date.now();
      router.refresh();
    };
    const interval = window.setInterval(refresh, 300000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
