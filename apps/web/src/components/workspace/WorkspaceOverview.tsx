"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Inbox, ArrowRight } from "lucide-react";
import { api, errorMessage, formatDate } from "@/lib/api";
import type { Overview } from "@/lib/types";
import { useWorkspace } from "./WorkspaceProvider";

export function WorkspaceOverview() {
  const { user } = useWorkspace();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api<Overview>("dashboard/overview/")
      .then((data) => {
        if (active) setData(data);
      })
      .catch((error) => {
        if (active) setError(errorMessage(error));
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <>
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">Your day, at a glance</span>
          <h1>Good to see you, {user.name.split(" ")[0]}.</h1>
          <p>Keep the next step clear for every student.</p>
        </div>
        <span className="date-label">
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </span>
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {!data && !error && (
        <div className="metric-grid" aria-busy="true">
          {[0, 1, 2, 3].map((value) => (
            <div key={value} className="metric-card skeleton" />
          ))}
        </div>
      )}
      {!!data?.metrics.length && (
        <div className="metric-grid">
          {data.metrics.map((metric, index) => (
            <div className={`metric-card metric-${index}`} key={metric.label}>
              <span>{metric.label}</span>
              <strong>{metric.value.toLocaleString("en-IN")}</strong>
              <span className="metric-caption">
                {user.capabilities.includes("leads.view_all")
                  ? "Across your admissions team"
                  : "Your assigned enquiries"}
              </span>
            </div>
          ))}
        </div>
      )}
      {data?.content && (
        <div className="metric-grid">
          {[
            { label: user.role === "seo" ? "Blogs & articles" : "Content pages", value: data.content.total },
            { label: "Published", value: data.content.published },
            { label: "Awaiting verification", value: data.content.unreviewed },
          ].map((metric) => (
            <div className="metric-card" key={metric.label}>
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
              <Link href={user.role === "digital_marketing" ? "/dashboard/marketing" : "/dashboard/seo"}>
                Open content workspace <ArrowUpRight size={14} />
              </Link>
            </div>
          ))}
        </div>
      )}
      {data?.recent_leads && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Latest enquiries</h2>
              <p>Recent students entering your pipeline.</p>
            </div>
            <Link className="text-link" href="/dashboard/crm">
              Open CRM <ArrowUpRight size={15} />
            </Link>
          </div>
          {data.recent_leads.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Interest</th>
                    <th>Source</th>
                    <th>Stage</th>
                    <th>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_leads.map((lead) => (
                    <tr key={lead.id}>
                      <td>
                        <strong>{lead.name}</strong>
                        <small>{lead.phone || lead.email}</small>
                      </td>
                      <td>{lead.interest || "General guidance"}</td>
                      <td>
                        <span className={`source-pill source-${lead.source}`}>
                          {lead.source}
                        </span>
                      </td>
                      <td>
                        <span className="status-pill">{lead.stage_name}</span>
                      </td>
                      <td>{formatDate(lead.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <Inbox size={32} />
              <h3>A clear inbox, ready for the first enquiry.</h3>
              <p>
                Website forms and connected ad lead forms will send new
                enquiries here.
              </p>
              <Link className="text-link" href="/contact-us">
                Open an enquiry form <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </section>
      )}
      {data && !data.recent_leads && !data.content && (
        <section className="panel">
          <h2>Your workspace is ready.</h2>
          <p>Use the navigation to open the tools assigned to your role.</p>
          {user.capabilities.includes("system.view") && (
            <Link className="button" href="/dashboard/developer">
              System & integrations <ArrowUpRight size={16} />
            </Link>
          )}
        </section>
      )}
      {!!data?.by_source?.length && (
        <section className="panel source-panel">
          <h2>Where enquiries come from</h2>
          <div className="source-breakdown">
            {data.by_source.map((source) => (
              <div key={source.source}>
                <span className={`source-pill source-${source.source}`}>
                  {source.source}
                </span>
                <strong>{source.count}</strong>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
