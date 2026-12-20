import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { ScrollExperience } from "@/components/public/ScrollExperience";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ScrollExperience>
      <SiteHeader />
      <main id="main-content">{children}</main>
      <SiteFooter />
    </ScrollExperience>
  );
}
