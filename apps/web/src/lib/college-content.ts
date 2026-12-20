import type { ContentPage, Faq } from "./types";

export function collegeLocation(page: ContentPage) {
  return [page.college_data?.city, page.college_data?.state].filter(Boolean).join(", ");
}

export function collegeDescription(page: ContentPage) {
  const location = collegeLocation(page);
  return `Explore ${page.heading}${location ? ` in ${location}` : ""}. Compare listed programmes, tuition periods, information sources and admission checks.`;
}

export function collegeFeeNote(fee = "") {
  if (!fee) return "A fee amount has not been added. Request the current, itemised fee schedule for your exact course.";
  if (/(?:\b(?:per\s+(?:year|annum|semester|course)|annual(?:ly)?|yearly|semester|full\s+course|total\s+(?:course|tuition))\b|\/\s*(?:year|yr|sem|course)\b)/i.test(fee)) {
    return "The period is shown as listed. Confirm the fee for your exact course, plus hostel, deposits and other charges.";
  }
  return "The course and fee period are not specified for this range. Confirm whether it is annual, per semester or for the full course.";
}

export function collegeFaqs(page: ContentPage): Faq[] {
  const data = page.college_data;
  const reference = data?.directory;
  const courseNames = [...new Set(reference?.programmes.length ? reference.programmes.map(course=>course.name) : (data?.courses || []).map(course => course.name))];
  const faqs: Faq[] = [];
  if (collegeLocation(page)) faqs.push({ question: `Where is ${page.heading} located?`, answer: `The college directory lists its location as ${collegeLocation(page)}. Confirm the exact campus address and travel arrangements with the institution before visiting.` });
  if (courseNames.length) faqs.push({ question: `Which courses are listed at ${page.heading}?`, answer: `The profile includes ${courseNames.slice(0, 5).join(", ")}${courseNames.length > 5 ? " and other course groups" : ""}. Open Courses & fees for specializations and available fee and duration details. Confirm current availability and eligibility with the institution.` });
  faqs.push({ question: `What fees are listed for ${page.heading}?`, answer: reference?.programmes.length ? "Open Courses & fees to compare the exact programme, amount and fee period. Reference listing figures are distinguished from individual programmes checked against official fee schedules for a named academic year. Confirm hostel, deposits, other charges and current refund rules with the institution." : `${data?.fee_range ? `The college-wide fee range is listed as ${data.fee_range}. ` : ""}${collegeFeeNote(data?.fee_range)}` });
  faqs.push({ question: `Does an enquiry guarantee admission to ${page.heading}?`, answer: "No. An enquiry requests guidance from Aao College. Admission, eligibility, selection, seat availability and final fees are decided by the institution." });
  const custom = page.faqs.filter(faq => !/^(How should I verify the information about |What should I compare before choosing this college or course\?|Can I request help with my application\?)/.test(faq.question) && !faqs.some(generated => generated.question.toLowerCase() === faq.question.toLowerCase()));
  return [...faqs, ...custom].slice(0, 30);
}

export function collegeSchemas(page: ContentPage, origin: string) {
  const data = page.college_data;
  return [
    { "@context": "https://schema.org", "@type": data?.organization_type || "CollegeOrUniversity", "@id": `${origin}${page.path}#college`, name: page.heading, url: `${origin}${page.path}`, description: collegeDescription(page), ...(data?.images?.length ? { image: data.images.map(image => new URL(image, origin).href) } : {}), ...(data?.city || data?.state ? { address: { "@type": "PostalAddress", addressLocality: data?.city || undefined, addressRegion: data?.state || undefined, addressCountry: "IN" } } : {}), ...(data?.website_url ? { sameAs: data.website_url } : {}) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: origin }, { "@type": "ListItem", position: 2, name: "Colleges", item: `${origin}/colleges` }, { "@type": "ListItem", position: 3, name: page.heading, item: `${origin}${page.path}` }] },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: collegeFaqs(page).map(faq=>({"@type":"Question",name:faq.question,acceptedAnswer:{"@type":"Answer",text:faq.answer}})) },
  ];
}
