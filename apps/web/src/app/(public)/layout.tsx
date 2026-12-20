import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { ScrollExperience } from "@/components/public/ScrollExperience";
import { ExamUpdatesStrip } from "@/components/public/ExamUpdatesStrip";
import { WhatsAppCta } from "@/components/public/WhatsAppCta";
import { GoogleTagManager } from "@/components/public/GoogleTagManager";
import { getDirectory } from "@/lib/directory";
import "@/styles/exam-updates.css";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const directory=await getDirectory("/colleges");
  return (
    <ScrollExperience>
      <GoogleTagManager />
      <SiteHeader directory={directory.facets}/>
      <ExamUpdatesStrip />
      <main id="main-content">{children}</main>
      <SiteFooter />
      <WhatsAppCta />
    </ScrollExperience>
  );
}
