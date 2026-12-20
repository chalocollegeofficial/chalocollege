"use client";

import { useEffect } from "react";

const nextPromptKey = "aaocollege:lead-next-prompt-at";
const submittedKey = "aaocollege:lead-enquiry-submitted";
const firstDelay = 20_000;
const repeatDelay = 5 * 60_000;
let nextPromptAt = 0;
let enquirySubmitted = false;

export function deferLeadPrompt() {
  nextPromptAt = Date.now() + repeatDelay;
  try {
    sessionStorage.setItem(nextPromptKey, String(nextPromptAt));
  } catch {
    // Keep the timer working when browser storage is unavailable.
  }
}

function nextDeadline() {
  try {
    const stored = Number(sessionStorage.getItem(nextPromptKey));
    if (Number.isFinite(stored) && stored > 0) nextPromptAt = stored;
  } catch {}
  if (!nextPromptAt) {
    nextPromptAt = Date.now() + firstDelay;
    try {
      sessionStorage.setItem(nextPromptKey, String(nextPromptAt));
    } catch {}
  }
  return nextPromptAt;
}

function hasSubmitted() {
  try {
    return enquirySubmitted || sessionStorage.getItem(submittedKey) === "1";
  } catch {
    return enquirySubmitted;
  }
}

export function useAutomaticLeadPrompt(open: boolean, onOpen: () => void) {
  useEffect(() => {
    const submitted = () => {
      enquirySubmitted = true;
      try {
        sessionStorage.setItem(submittedKey, "1");
      } catch {}
    };
    window.addEventListener("aaocollege:enquiry-submitted", submitted);
    return () =>
      window.removeEventListener("aaocollege:enquiry-submitted", submitted);
  }, []);

  useEffect(() => {
    if (open || hasSubmitted()) return;
    let timer: number;
    const offerGuidance = () => {
      window.clearTimeout(timer);
      if (hasSubmitted()) return;
      const remaining = nextDeadline() - Date.now();
      if (remaining > 0) {
        timer = window.setTimeout(offerGuidance, remaining);
        return;
      }
      if (
        document.visibilityState !== "visible" ||
        document.activeElement?.matches(
          'input, textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"])',
        ) ||
        document.querySelector("dialog[open], .enquiry-form button:disabled")
      ) {
        timer = window.setTimeout(offerGuidance, 10_000);
        return;
      }
      deferLeadPrompt();
      onOpen();
    };
    timer = window.setTimeout(
      offerGuidance,
      Math.max(0, nextDeadline() - Date.now()),
    );
    document.addEventListener("visibilitychange", offerGuidance);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", offerGuidance);
    };
  }, [open, onOpen]);
}
