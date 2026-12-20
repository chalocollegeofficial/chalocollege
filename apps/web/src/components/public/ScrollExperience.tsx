"use client";

import { useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function ScrollExperience({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(
        "(prefers-reduced-motion: no-preference)",
        () => {
          gsap.to(".reading-progress", {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.2,
            },
          });
          const hero = root.current?.querySelector(".cinema-hero");
          if (hero) {
            gsap.from(".cinema-copy > *", {
              y: 20,
              opacity: 0.8,
              duration: 0.7,
              stagger: 0.08,
              ease: "power3.out",
              clearProps: "all",
            });
            gsap.fromTo(
              ".cinema-image",
              { scale: 1.06, yPercent: -3 },
              {
                scale: 1,
                yPercent: 7,
                ease: "none",
                scrollTrigger: {
                  trigger: hero,
                  start: "top top",
                  end: "bottom top",
                  scrub: 0.6,
                },
              },
            );
          }
          gsap.utils
            .toArray<HTMLElement>(
              root.current?.querySelectorAll("[data-reveal]") || [],
            )
            .forEach((element) => {
              gsap.from(element, {
                y: 32,
                opacity: 0,
                duration: 0.8,
                ease: "power2.out",
                clearProps: "all",
                scrollTrigger: {
                  trigger: element,
                  start: "top 92%",
                  once: true,
                },
              });
            });
        },
        root,
      );
      media.add(
        "(min-width: 900px) and (prefers-reduced-motion: no-preference)",
        () => {
          const images =
            root.current?.querySelectorAll<HTMLElement>(".journey-frame");
          const steps =
            root.current?.querySelectorAll<HTMLElement>(".journey-step");
          if (!images || !steps) return;
          steps.forEach((step, index) => {
            if (!index) return;
            gsap.fromTo(
              images[index],
              { opacity: 0, scale: 1.04 },
              {
                opacity: 1,
                scale: 1,
                duration: 0.65,
                ease: "power2.out",
                scrollTrigger: {
                  trigger: step,
                  start: "top 55%",
                  toggleActions: "play none none reverse",
                },
              },
            );
          });
        },
        root,
      );
      return () => media.revert();
    },
    { scope: root, dependencies: [pathname], revertOnUpdate: true },
  );

  return (
    <div ref={root} className="public-site">
      <div className="reading-progress" aria-hidden="true" />
      {children}
    </div>
  );
}
