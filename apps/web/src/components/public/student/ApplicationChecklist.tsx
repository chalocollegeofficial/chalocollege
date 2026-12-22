"use client";

import { useState } from "react";
import styles from "./StudentUtilities.module.css";

const steps = [
  "I checked the exact programme, campus and current eligibility rules.",
  "I opened the official application portal and information bulletin.",
  "I checked my name, date of birth, subjects and marks against the required documents.",
  "My photograph, signature and certificates match the specified formats.",
  "I reviewed course choices, category details and the complete application preview.",
  "I checked the official payment confirmation and saved the receipt.",
  "I saved the application confirmation and noted the next official deadline.",
];

export function ApplicationChecklist() {
  const [checked, setChecked] = useState<boolean[]>(steps.map(() => false));
  const completed = checked.filter(Boolean).length;
  return <section className={styles.checklist} aria-labelledby="application-checklist-heading">
    <span className="eyebrow">YOUR APPLICATION, STEP BY STEP</span>
    <h2 id="application-checklist-heading">Application readiness checklist</h2>
    <p>Tick the steps you have completed. Progress lasts for this page visit; no documents or account details are uploaded.</p>
    <p role="status">{completed} of {steps.length} steps checked</p>
    <progress value={completed} max={steps.length} aria-label="Application readiness" />
    <fieldset><legend className="sr-only">Review your application steps</legend>{steps.map((step, index) =>
      <label key={step}><input type="checkbox" checked={checked[index]} onChange={(event) => {
        const next = [...checked]; next[index] = event.target.checked; setChecked(next);
      }} /><span>{step}</span></label>
    )}</fieldset>
    <button className="button" type="button" onClick={() => setChecked(steps.map(() => false))}>Reset checklist</button>
    <p>Completing this checklist does not submit an application or confirm eligibility.</p>
  </section>;
}
