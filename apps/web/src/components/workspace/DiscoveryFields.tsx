import type { ContentPage } from "@/lib/types";

const fields: Record<string, [string, string, string][]> = {
  exam: [["name", "Exam name", "text"], ["code", "Exam short name", "text"], ["category", "Exam category", "text"], ["authority", "Conducting authority", "text"], ["official_url", "Official examination URL", "url"], ["overview", "Exam overview", "textarea"], ["eligibility", "Eligibility details", "textarea"], ["pattern", "Exam pattern", "textarea"]],
  scholarship: [["name", "Scholarship name", "text"], ["provider", "Scholarship provider", "text"], ["category", "Scholarship category", "text"], ["audience", "Eligible audience", "textarea"], ["description", "Scheme details", "textarea"], ["official_url", "Official scholarship URL", "url"], ["guidelines_url", "Guidelines URL", "url"], ["amount", "Award / support amount", "text"], ["deadline", "Verified application deadline", "date"]],
};

export function DiscoveryFields({ kind, page }: { kind: string; page: ContentPage | null }) {
  const data = page?.discovery_data as unknown as Record<string, string> | undefined;
  return <fieldset><legend>{kind === "exam" ? "Examination facts" : "Scholarship facts"}</legend><p className="small-note">Use current organizer sources. Leave unknown facts empty. Feed checks keep these saved editorial facts.</p>{fields[kind]?.map(([key, label, type]) => <label key={key}>{label}{type === "textarea" ? <textarea name={`discovery_${key}`} rows={3} maxLength={4000} defaultValue={data?.[key] || ""} /> : <input name={`discovery_${key}`} type={type} maxLength={1000} required={key === "name" || key === "official_url"} defaultValue={data?.[key] || (key === "name" ? page?.heading : "") || ""} />}</label>)}</fieldset>;
}

export function readDiscoveryFields(kind: string, form: FormData) {
  return Object.fromEntries((fields[kind] || []).map(([key]) => [key, form.get(`discovery_${key}`) || ""]));
}
