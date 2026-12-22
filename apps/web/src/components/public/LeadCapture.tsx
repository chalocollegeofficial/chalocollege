"use client";

import { useEffect, useId, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, MessageCircle, X } from "lucide-react";
import { LeadForm } from "./LeadForm";
import { deferLeadPrompt, useAutomaticLeadPrompt } from "./useAutomaticLeadPrompt";
import styles from "./LeadCapture.module.css";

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
    deferLeadPrompt();
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      deferLeadPrompt();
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
            <Link href="/contact-us" onClick={onClose}>
              Contact our team
            </Link>
          </p>
        </div>
      </div>
    </dialog>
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
  useAutomaticLeadPrompt(open, onOpen);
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
      {open && (
        <LeadDialog sourcePage={sourcePage} onClose={onClose} />
      )}
    </>
  );
}
