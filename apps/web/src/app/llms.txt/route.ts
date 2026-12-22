import { absoluteUrl, textResponse } from "@/lib/search-discovery";

export const dynamic = "force-dynamic";

export function GET() {
  return textResponse(`# Aao College

> Indian college and course discovery, admission guidance, and source-linked entrance examination updates.

## Browse
- [Colleges](${absoluteUrl("/colleges")}): Institution profiles, programme information and available campus photos.
- [Courses](${absoluteUrl("/courses")}): Qualifications and course guides.
- [Locations](${absoluteUrl("/college-locations")}): State and city college collections.
- [Entrance exams](${absoluteUrl("/entrance-exams")}): Exam guides and official source links.
- [Exam updates](${absoluteUrl("/entrance-exam-updates")}): Automatically synchronized notices from supported official sources.
- [Admission guides](${absoluteUrl("/admission-guides")}): Student resources and editorial articles.
- [Scholarships](${absoluteUrl("/scholarships")}): Financial support schemes and issuing-authority links.

## Student tools
- [Compare colleges](${absoluteUrl("/compare-colleges")}): Compare shortlisted institutions and share a selection.
- [Education loan EMI calculator](${absoluteUrl("/education-loan-emi-calculator")}): Estimate repayment scenarios.
- [Exam results](${absoluteUrl("/entrance-exam-results")}): Source-linked result and scorecard notices.
- [College application forms](${absoluteUrl("/college-application-forms")}): Application notices and a preparation checklist.

## Publication indexes
- [XML sitemap index](${absoluteUrl("/sitemap.xml")}): Current indexable public URLs, grouped by subject.
- [Complete public link catalog](${absoluteUrl("/llms-full.txt")}): Automatically updated titles, descriptions and canonical page links; not a full-content export.

## Information quality
Use the individual page's source links and review dates. Fees, eligibility, recognition and deadlines must be confirmed with the institution or issuing authority for the relevant academic cycle. A source-check time is not an exam date or a human review date. Automated notices summarize official sources; Aao College is not an examination authority. Directory inclusion is not an endorsement, affiliation, admission guarantee or ranking.

## Editorial information
- [Editorial policy](${absoluteUrl("/editorial-policy")})
- [Data methodology](${absoluteUrl("/college-data-methodology")})

This optional discovery file does not replace the website, robots.txt, or XML sitemaps.
`);
}
