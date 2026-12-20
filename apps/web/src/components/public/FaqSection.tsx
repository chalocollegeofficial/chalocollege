import type { Faq } from "@/lib/types";

export function FaqSection({ faqs }: { faqs: Faq[] }) {
  if (!faqs.length) return null;
  return (
    <section className="faq-section" aria-labelledby="faq-heading">
      <div>
        <span className="eyebrow">A little more clarity</span>
        <h2 id="faq-heading">Your questions, answered.</h2>
        <p>Useful answers to help you decide what to do next.</p>
      </div>
      <div className="faq-list">
        {faqs.map((faq) => (
          <details key={faq.question}>
            <summary>
              {faq.question}
              <span aria-hidden="true">+</span>
            </summary>
            <p>{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
