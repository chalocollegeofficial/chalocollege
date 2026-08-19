export const TRUST_PAGE_CONTENT = {
  'editorial-policy': {
    path: '/editorial-policy',
    title: 'Editorial Policy | Aao College',
    description:
      'Learn how Aao College researches, reviews, updates, and corrects college, course, admission, and student guidance content.',
    heading: 'Editorial Policy',
    intro:
      'Our goal is to help students make informed education decisions with content that is useful, transparent, and separated from commercial enquiries.',
    updatedLabel: 'Last reviewed: 19 August 2026',
    sections: [
      {
        heading: 'How we create content',
        paragraphs: [
          'The Aao College editorial team prepares college profiles, course guides, admission explainers, and student resources using institution-provided information, official websites, regulator or university sources where available, and structured data supplied to our platform.',
          'We write for students and families in plain language. Important claims such as fees, eligibility, deadlines, approvals, affiliation, and placement figures should be traceable to a named source or clearly presented as institution-reported information.',
        ],
      },
      {
        heading: 'Review and updates',
        paragraphs: [
          'Content may be reviewed by an editor or an education counselor before publication. Each article and college record can store its source links, reviewer, and verification date so future updates are auditable.',
          'Education information changes frequently. Readers should confirm time-sensitive details with the college, university, examination authority, or regulator before submitting an application or payment.',
        ],
      },
      {
        heading: 'Independence and commercial relationships',
        paragraphs: [
          'A college listing, counseling enquiry, or promotional relationship does not guarantee a favorable editorial conclusion. Paid or sponsored material should be identified as such and must not be presented as an independent ranking.',
          'Search ordering and curated landing pages are intended to improve discovery; they do not constitute an endorsement or an official national ranking unless a named ranking source is shown.',
        ],
      },
      {
        heading: 'Corrections',
        paragraphs: [
          'If you find inaccurate or outdated information, email info@aaocollege.com with the page URL, the information to be corrected, and an authoritative supporting source. We review substantiated correction requests and update the verification record where appropriate.',
        ],
      },
    ],
  },
  'college-data-methodology': {
    path: '/college-data-methodology',
    title: 'College Data Methodology | Aao College',
    description:
      'See how Aao College collects, qualifies, displays, verifies, and updates college, course, fee, placement, and PG listing information.',
    heading: 'College Data Methodology',
    intro:
      'This page explains what our college data means, where it can come from, and how students should use it while shortlisting institutions.',
    updatedLabel: 'Last reviewed: 19 August 2026',
    sections: [
      {
        heading: 'Data sources',
        paragraphs: [
          'College and course information can come from official college or university pages, brochures, regulator or affiliating-body records, institution submissions, and updates gathered by the Aao College team. A source URL and last-verified date can be recorded for each college profile.',
          'PG information is submitted by property owners or platform administrators and is published only after approval. Approval means the listing passed the platform review workflow; it is not a legal, safety, or quality certification.',
        ],
      },
      {
        heading: 'How curated pages are generated',
        paragraphs: [
          'City pages are published only when a city has enough college profiles to form a useful list. Course-category pages use structured course names and category matching rules. City-and-course pages are created only when at least two colleges meet both criteria.',
          'We do not publish every possible filter combination. This reduces repetitive pages and keeps search-indexable pages focused on meaningful student needs.',
        ],
      },
      {
        heading: 'Fees, placements, rankings, and approvals',
        paragraphs: [
          'Fee ranges may exclude hostel, examination, security, or other charges unless the profile states otherwise. Placement figures are often institution-reported and can vary by program, graduating class, and calculation method.',
          'Labels such as “Top College” are descriptive unless an external ranking name and year are provided. Affiliation or approval information should always be rechecked against the relevant official body for the admission year.',
        ],
      },
      {
        heading: 'Verification and student responsibility',
        paragraphs: [
          'We use verification dates to prioritize records that need review. Even a recently checked profile can change after publication, so students should verify eligibility, fees, deadlines, refund terms, recognition, and seat availability with authoritative sources before making a decision.',
        ],
      },
    ],
  },
  'authors/aao-college-team': {
    path: '/authors/aao-college-team',
    title: 'Aao College Editorial Team | Author Profile',
    description:
      'Meet the Aao College editorial team responsible for researching and maintaining college, course, admission, and career guidance content.',
    heading: 'Aao College Editorial Team',
    intro:
      'The Aao College Editorial Team maintains the platform’s college profiles, course information, admission resources, and student guides with input from education counselors and platform administrators.',
    updatedLabel: 'Profile reviewed: 19 August 2026',
    sections: [
      {
        heading: 'What the team covers',
        paragraphs: [
          'The team focuses on college discovery, course selection, admissions, scholarships, education finance, entrance-exam planning, student accommodation, and early career guidance.',
          'Our work combines structured database maintenance with student-friendly explanations. Where a named individual author or reviewer is available, that information is displayed on the article page.',
        ],
      },
      {
        heading: 'Editorial responsibilities',
        paragraphs: [
          'The team is responsible for clear sourcing, avoiding unsupported guarantees, distinguishing institution-reported figures from independent findings, and correcting material errors. Time-sensitive information is marked for verification and should be confirmed with official sources.',
        ],
      },
      {
        heading: 'Contact the team',
        paragraphs: [
          'For editorial feedback or a correction request, email info@aaocollege.com and include the relevant page URL. For personalized admission counseling, use the contact page so the enquiry reaches the appropriate counselor.',
        ],
      },
    ],
  },
};

export const getTrustPageContent = (pageKey) => TRUST_PAGE_CONTENT[pageKey] || null;
