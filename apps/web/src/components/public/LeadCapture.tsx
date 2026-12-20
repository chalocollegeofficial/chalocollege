"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, MessageCircle, X } from "lucide-react";
import { LeadForm } from "./LeadForm";
import styles from "./LeadCapture.module.css";

const seenKey = "aaocollege:lead-prompt-seen";
let seenThisVisit = false;

function rememberPrompt() {
  seenThisVisit = true;
  try {
    sessionStorage.setItem(seenKey, "1");
  } catch {
    /* Private browsing can disable storage. */
  }
}

function hasSeenPrompt() {
  try {
    return seenThisVisit || sessionStorage.getItem(seenKey) === "1";
  } catch {
    return seenThisVisit;
  }
}

function LeadDialog({
  sourcePage,
  onClose,
}: {
  sourcePage: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    rememberPrompt();
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          onClose();
      }}
    >
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label="Close guidance form"
      >
        <X size={21} />
      </button>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <span className={styles.eyebrow}>YOUR PLANS. A LITTLE GUIDANCE.</span>
          <MessageCircle
            size={36}
            strokeWidth={1.3}
            className={styles.symbol}
            aria-hidden="true"
          />
          <h2 id={titleId}>
            A clearer path
            <br /> to your next chapter.
          </h2>
          <p>
            Share what you have in mind. Let’s talk through your college and
            course options.
          </p>
          <ul>
            {[
              "Compare your college options",
              "Understand courses & eligibility",
              "Plan your application",
            ].map((text) => (
              <li key={text}>
                <Check size={16} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
          <span className={styles.note}>
            Your decisions, with support along the way.
          </span>
        </div>
        <div className={styles.form}>
          <h3>Request a callback</h3>
          <p>Leave your details. Our counselling team will get in touch.</p>
          <LeadForm compact sourcePage={sourcePage} />
          <p className={styles.privacy}>
            Your details are used to respond to your enquiry.{" "}
            <Link href="/contact" onClick={onClose}>
              Contact our team
            </Link>
          </p>
        </div>
      </div>
    </dialog>
  );
}

function ReadingPrompt({
  sourcePage,
  onOpen,
}: {
  sourcePage: string;
  onOpen: () => void;
}) {
  const [prompt, setPrompt] = useState(false);
  const prompted = useRef(false);
  useEffect(() => {
    let readingTimeElapsed = false;
    const offerGuidance = () => {
      if (
        !readingTimeElapsed ||
        prompted.current ||
        hasSeenPrompt() ||
        document.visibilityState !== "visible" ||
        !matchMedia("(min-width: 900px)").matches
      )
        return;
      if (
        sourcePage === "/contact" ||
        /privacy|terms|editorial|methodology/.test(sourcePage)
      )
        return;
      if (
        document.activeElement?.matches("input, textarea, select") ||
        document.querySelector("dialog[open]")
      )
        return;
      const distance = document.documentElement.scrollHeight - innerHeight;
      if (distance <= 0 || scrollY < distance * 0.25) return;
      prompted.current = true;
      rememberPrompt();
      setPrompt(true);
    };
    const submitted = () => {
      rememberPrompt();
      setPrompt(false);
    };
    const timer = window.setTimeout(() => {
      readingTimeElapsed = true;
      offerGuidance();
    }, 20000);
    window.addEventListener("scroll", offerGuidance, { passive: true });
    window.addEventListener("aaocollege:enquiry-submitted", submitted);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", offerGuidance);
      window.removeEventListener("aaocollege:enquiry-submitted", submitted);
    };
  }, [sourcePage]);
  const requestGuidance = () => {
    rememberPrompt();
    setPrompt(false);
    onOpen();
  };
  return (
    <>
      {prompt && (
        <aside className={styles.prompt} aria-label="College counselling">
          <button
            type="button"
            className={styles.dismiss}
            aria-label="Dismiss counselling prompt"
            onClick={() => setPrompt(false)}
          >
            <X size={18} />
          </button>
          <span className={styles.eyebrow}>
            A LITTLE HELP WITH THE NEXT STEP?
          </span>
          <h2>Let’s talk about your options.</h2>
          <p>Get personal guidance on colleges, courses and applications.</p>
          <button
            type="button"
            onClick={requestGuidance}
            aria-haspopup="dialog"
          >
            Talk to a counselor
            <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </aside>
      )}
    </>
  );
}

export function LeadCapture({
  sourcePage,
  open,
  onOpen,
  onClose,
}: {
  sourcePage: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <button
        type="button"
        className={styles.mobileTrigger}
        onClick={onOpen}
        aria-haspopup="dialog"
      >
        <MessageCircle size={18} aria-hidden="true" />
        Get guidance
        <ArrowUpRight size={16} aria-hidden="true" />
      </button>
      {open ? (
        <LeadDialog sourcePage={sourcePage} onClose={onClose} />
      ) : (
        <ReadingPrompt sourcePage={sourcePage} onOpen={onOpen} />
      )}
    </>
  );
}
