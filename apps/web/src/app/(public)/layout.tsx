import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { ScrollExperience } from "@/components/public/ScrollExperience";
import { ExamUpdatesStrip } from "@/components/public/ExamUpdatesStrip";
import { WhatsAppCta } from "@/components/public/WhatsAppCta";
import { GoogleTagManager } from "@/components/public/GoogleTagManager";
import "@/styles/exam-updates.css";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ScrollExperience>
      <GoogleTagManager />
      <SiteHeader />
      <ExamUpdatesStrip />
      <main id="main-content">{children}</main>
      <SiteFooter />
      <WhatsAppCta />
    </ScrollExperience>
  );
}
