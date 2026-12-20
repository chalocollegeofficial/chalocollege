"use client";

import type { CollegeData } from "@/lib/types";
import styles from "./CollegeProfileFields.module.css";

export function readCollegeProfile(form: FormData, current?: CollegeData) {
  const fields = ["city", "state", "college_type", "affiliation", "fee_range", "overview", "summary", "website_url", "brochure_url"];
  return {
    ...current,
    ...Object.fromEntries(fields.map(field => [field, String(form.get(`college_${field}`) || "").trim()])),
    images: String(form.get("college_images") || "").split("\n").map(value => value.trim()).filter(Boolean),
    facilities: String(form.get("college_facilities") || "").split("\n").map(value => value.trim()).filter(Boolean),
    courses: JSON.parse(String(form.get("college_courses") || "[]")),
    ...(current?.directory ? { directory: { ...current.directory, programmes: JSON.parse(String(form.get("college_programmes") || JSON.stringify(current.directory.programmes))) } } : {}),
  };
}

export function CollegeProfileFields({ data }: { data?: CollegeData }) {
  return <fieldset className={styles.fields}>
    <legend>College profile</legend>
    <p className="small-note">These details appear in the college page&apos;s overview, gallery, fee snapshot and course groups. Leave missing facts blank.</p>
    <div className="form-grid">
      <label>City<input name="college_city" defaultValue={data?.city} /></label>
      <label>State<input name="college_state" defaultValue={data?.state} /></label>
      <label>Institution type<input name="college_college_type" defaultValue={data?.college_type} placeholder="For example, Private" /></label>
      <label>Affiliation / status<input name="college_affiliation" defaultValue={data?.affiliation} /></label>
      <label>College-wide fee range<input name="college_fee_range" defaultValue={data?.fee_range} placeholder="Include the fee period if known" /></label>
      <label>College website<input name="college_website_url" type="url" defaultValue={data?.website_url} placeholder="https://" /></label>
      <label>Brochure URL<input name="college_brochure_url" type="url" defaultValue={data?.brochure_url} placeholder="https://" /></label>
    </div>
    <label>Short introduction<textarea name="college_summary" defaultValue={data?.summary} rows={3} /></label>
    <label>About the college<textarea name="college_overview" defaultValue={data?.overview} rows={7} /></label>
    <label>College photo URLs — one per line<textarea name="college_images" defaultValue={data?.images?.join("\n")} rows={5} placeholder="Public URLs from the college image storage" /></label>
    <label>Facilities — one per line<textarea name="college_facilities" defaultValue={data?.facilities?.join("\n")} rows={5} /></label>
    <details><summary>Edit course groups and specializations</summary><p className="small-note">Keep this list as valid JSON. Each group contains its name, level, eligibility, admission process and subcategories with name, fee and duration. Empty fee or duration values are shown as &ldquo;Not listed&rdquo;.</p><label>Course data<textarea name="college_courses" defaultValue={JSON.stringify(data?.courses || [], null, 2)} rows={18} spellCheck={false} /></label></details>
    {data?.directory&&<details><summary>Edit sourced programme and fee entries</summary><p className="small-note">Keep the fee period, source URL and academic year. Mark a fee as officially checked only after reviewing its institution source; source checks do not replace editorial review.</p><label>Sourced programme entries<textarea name="college_programmes" defaultValue={JSON.stringify(data.directory.programmes,null,2)} rows={20} spellCheck={false}/></label></details>}
  </fieldset>;
}
