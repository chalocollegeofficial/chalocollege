import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const chapters = [
  {
    title: "Find your fit.",
    label: "EXPLORE WITH PURPOSE",
    text: "A good college is personal. Compare courses, eligibility and fees against what matters to you, then build a shortlist you understand.",
    href: "/colleges",
    action: "Explore the colleges",
    image: "/images/iit-roorkee-campus.webp",
    alt: "The historic main building and lawns at IIT Roorkee, India",
    caption: "IIT Roorkee, Uttarakhand",
    points: [
      "Courses & entrance requirements",
      "Fees, location & your priorities",
    ],
  },
  {
    title: "Make a plan.",
    label: "TURN QUESTIONS INTO NEXT STEPS",
    text: "From course choices to application documents, work through the details with a counselor. Know what to prepare, what to ask and what to verify.",
    href: "/admission-counselling",
    action: "See how we can help",
    image: "/images/students.jpg",
    alt: "Three students studying together outdoors with books and a laptop",
    caption: "Student life in India",
    points: ["Applications & documents", "Questions for the admissions office"],
  },
  {
    title: "Feel at home.",
    label: "THINK BEYOND THE CLASSROOM",
    text: "Your day-to-day life matters, too. Explore student accommodation, consider your commute and budget, and prepare for a new city at your own pace.",
    href: "/student-accommodation",
    action: "Find student accommodation",
    image: "/images/campus.jpg",
    alt: "Students meeting outdoors on a campus in Dehradun",
    caption: "UPES campus, Dehradun",
    points: [
      "Accommodation & the daily commute",
      "Rent, deposits & living costs",
    ],
  },
];

export function JourneySection() {
  return (
    <section className="journey-section" aria-labelledby="journey-heading">
      <div className="container">
        <div className="journey-heading" data-reveal>
          <span className="edition-label">THE BIG PICTURE</span>
          <h2 id="journey-heading">
            More than an admission.
            <br />
            <span>A beginning.</span>
          </h2>
          <p>
            Three parts of the journey. A real person to help you through them.
          </p>
        </div>
        <div className="journey-grid">
          <div className="journey-visual" aria-hidden="true">
            {chapters.map((chapter) => (
              <figure className="journey-frame" key={chapter.title}>
                <Image
                  src={chapter.image}
                  alt=""
                  fill
                  sizes="(min-width: 900px) 48vw, 100vw"
                />
                <figcaption className="journey-photo-label">
                  <span>THE POSSIBILITIES AHEAD</span>
                  {chapter.caption}
                </figcaption>
              </figure>
            ))}
            <div className="journey-progress">
              <span />
            </div>
          </div>
          <div className="journey-chapters">
            {chapters.map((chapter, index) => (
              <article className="journey-step" key={chapter.title}>
                <div className="chapter-copy" data-reveal>
                  <span className="chapter-number">0{index + 1}</span>
                  <span className="edition-label">{chapter.label}</span>
                  <h3>{chapter.title}</h3>
                  <p>{chapter.text}</p>
                  <ul className="chapter-points">
                    {chapter.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  <Link href={chapter.href} className="journal-link">
                    {chapter.action}
                    <ArrowUpRight size={19} />
                  </Link>
                </div>
                <div className="journey-mobile-image">
                  <Image
                    src={chapter.image}
                    alt={chapter.alt}
                    width={900}
                    height={650}
                    sizes="(max-width: 899px) 100vw, 1px"
                  />
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
