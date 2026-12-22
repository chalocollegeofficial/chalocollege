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
          }
          gsap.utils
            .toArray<HTMLElement>(
              root.current?.querySelectorAll("[data-reveal]") || [],
            )
            .forEach((element) => {
              gsap.from(element, {
                y: 28,
                opacity: 0,
                duration: 0.9,
                ease: "power2.out",
                clearProps: "all",
                scrollTrigger: {
                  trigger: element,
                  start: "top 94%",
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
          const hero = root.current?.querySelector(".cinema-hero");
          if (!hero) return;
          if (hero) {
            gsap.fromTo(
              ".cinema-image",
              { scale: 1.08, yPercent: -2 },
              {
                scale: 1,
                yPercent: 7,
                ease: "none",
                scrollTrigger: {
                  trigger: hero,
                  start: "top top",
                  end: "bottom top",
                  scrub: 0.8,
                },
              },
            );
          }
          gsap.to(".cinema-copy", {
            y: 64,
            ease: "none",
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: 0.8,
            },
          });
          gsap.fromTo(
            ".campus-portrait-image img",
            { scale: 1.12 },
            {
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: ".campus-portrait",
                start: "top bottom",
                end: "bottom top",
                scrub: 1,
              },
            },
          );
          gsap.fromTo(
            ".journey-progress > span",
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: "none",
              scrollTrigger: {
                trigger: ".journey-chapters",
                start: "top 55%",
                end: "bottom 55%",
                scrub: 0.5,
              },
            },
          );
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
