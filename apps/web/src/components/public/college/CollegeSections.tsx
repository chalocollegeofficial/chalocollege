import { Children, type ReactNode } from "react";
import { BookOpen, Building2, Camera, ClipboardCheck, HelpCircle, LayoutDashboard } from "lucide-react";
import styles from "./CollegeSections.module.css";
import pageStyles from "./CollegePage.module.css";

const sections = [
  { id: "overview", title: "Overview", description: "About the institution", Icon: LayoutDashboard },
  { id: "courses", title: "Courses & fees", description: "Programs and specializations", Icon: BookOpen },
  { id: "facilities", title: "Facilities", description: "Life and support on campus", Icon: Building2 },
  { id: "photos", title: "Photos", description: "Explore the campus gallery", Icon: Camera },
  { id: "admission", title: "Admission checks", description: "Before you apply", Icon: ClipboardCheck },
  { id: "faqs", title: "FAQs", description: "Find a clear answer", Icon: HelpCircle },
];

export function CollegeSections({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  const panels = Children.toArray(children);
  return <div className={styles.browser} data-college-sections>
    <fieldset className={styles.cards}>
      <legend className="sr-only">Choose college information</legend>
      {sections.map(({ id, title, description, Icon }, index) => <div key={id} className={styles.choice}>
        <input className="sr-only" id={`college-view-${id}`} type="radio" name="college-information" value={id} defaultChecked={index === 0} aria-controls={`college-panel-${id}`} />
        <label htmlFor={`college-view-${id}`} id={`college-label-${id}`}><Icon size={23} aria-hidden="true" /><span><strong>{title}</strong><small>{description}</small></span><span className={styles.indicator} aria-hidden="true" /></label>
      </div>)}
    </fieldset>
    <div className={pageStyles.layout}>
      <div className={pageStyles.main}>{sections.map(({ id }) => <div key={id} id={`college-panel-${id}`} data-panel={id} className={styles.panel} role="region" aria-labelledby={`college-label-${id}`}>{panels[sections.findIndex(item => item.id === id)]}</div>)}</div>
      {aside}
    </div>
  </div>;
}
