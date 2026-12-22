import Link from "next/link";
import { FaqSection } from "../FaqSection";
import styles from "./Directory.module.css";

const faqs = [
  { question: "How do I compare colleges in India?", answer: "Search for a college and add up to four profiles. Select the same qualification, then compare locations, listed programmes, fee periods and available source evidence. Open each college profile to verify programme details before applying." },
  { question: "Can I compare college fees for the same course?", answer: "Choose a qualification after adding colleges. The table shows a listed fee example for that qualification where one is available. Check the specialisation, academic year and whether the fee is first-year, annual or full-course; missing or different-period amounts cannot establish which college costs less." },
  { question: "Does a higher fee or ranking mean a college is better?", answer: "Neither alone establishes the best match. Compare the exact programme, eligibility, recognised campus, learning facilities, total costs and sourced placement outcomes alongside your own priorities." },
  { question: "How can I share my college comparison?", answer: "Add your colleges, choose a qualification if needed and select Share comparison. The page address contains the chosen profiles, so opening it restores the comparison. No account is required to use the tool." },
];

export function ComparisonGuide() {
  return <>
    <section className={styles.editorial} aria-labelledby="comparison-guide-heading">
      <div>
        <span className={styles.eyebrow}>CHOOSE WITH EVIDENCE</span>
        <h2 id="comparison-guide-heading">How to compare colleges before admission</h2>
        <p>Use the search above to add up to four colleges. Keep the same qualification and campus in view, then record what each source actually confirms.</p>
        <p>Start with <Link href="/colleges">all colleges</Link>, <Link href="/college-locations">colleges by city and state</Link> or <Link href="/courses">courses and qualifications</Link>. Read our <Link href="/best-colleges-in-india">guide to finding your best college match</Link> when building your shortlist.</p>
        <p>After comparing tuition and living costs, explore the <Link href="/education-loan-emi-calculator">education loan EMI calculator</Link> for an estimated monthly repayment.</p>
      </div>
      <ol>
        <li><strong>Match the programme.</strong><p>Check the qualification, specialisation, duration and study mode. A college-wide number may cover a different course.</p></li>
        <li><strong>Match the fee period.</strong><p>A first-year amount, an annual charge and a full-course total are different. Ask for hostel, mess, deposits and other compulsory charges separately.</p></li>
        <li><strong>Read the evidence.</strong><p>Open each profile and its sources. Confirm the academic year, admission route, recognition and current deadline with the institution.</p></li>
        <li><strong>Keep unanswered questions.</strong><p>A missing figure is a reason to ask the college. Compare placement reports for the same graduating batch and programme.</p></li>
      </ol>
    </section>
    <FaqSection faqs={faqs} />
  </>;
}
