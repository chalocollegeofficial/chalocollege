"use client";

import { useState } from "react";
import { useWorkspace } from "./WorkspaceProvider";
import { ContentWorkspace } from "./ContentWorkspace";
import { BacklinkWorkspace } from "./BacklinkWorkspace";
import styles from "./MarketingWorkspace.module.css";

export function SeoWorkspace() {
  const { user } = useWorkspace();
  const [tab, setTab] = useState("articles");
  if (user.role === "digital_marketing") return <section className="panel"><h1>Use your Digital Marketing workspace.</h1></section>;
  return <>
    <nav className={styles.tabs} aria-label="Editorial workspace">
      <button aria-pressed={tab === "articles"} onClick={() => setTab("articles")}>Blogs & articles</button>
      {user.capabilities.includes("backlinks.manage") && <button aria-pressed={tab === "backlinks"} onClick={() => setTab("backlinks")}>Backlinks</button>}
    </nav>
    {tab === "articles" ? <ContentWorkspace mode="seo" /> : <BacklinkWorkspace />}
  </>;
}
