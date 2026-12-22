"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { api, errorMessage } from "@/lib/api";

export function LeadForm({
  interest = "",
  sourcePage = "/",
  compact = false,
}: {
  interest?: string;
  sourcePage?: string;
  compact?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const submissionId = useRef<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      submissionId.current ??= globalThis.crypto.randomUUID();
      await api("public/leads/", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          phone: form.get("phone"),
          email: form.get("email") || "",
          interest: form.get("interest"),
          message: form.get("message") || "",
          consent: form.get("consent") === "on",
          source_page: sourcePage,
          submission_id: submissionId.current,
          website: form.get("website") || "",
        }),
      });
      setSubmitted(true);
      window.dispatchEvent(new Event("aaocollege:enquiry-submitted"));
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setPending(false);
    }
  }
  if (submitted)
    return (
      <section
        className={`enquiry-success${compact ? " enquiry-success-compact" : ""}`}
        role="status"
        tabIndex={-1}
        ref={(element) => element?.focus()}
      >
        <CheckCircle2 size={36} />
        <h2>Your next step is in motion.</h2>
        <p>
          We received your enquiry. Our counseling team will contact you using
          the details you shared.
        </p>
      </section>
    );
  return (
    <section
      className={compact ? "enquiry-compact" : "enquiry-section"}
      id={compact ? undefined : "get-guidance"}
    >
      {!compact && (
        <div className="enquiry-intro">
          <span className="eyebrow">Let’s figure it out, together</span>
          <h2>
            A clearer plan for
            <br />
            your next chapter.
          </h2>
          <p>
            Tell us what you are looking for. Our team can help you compare your
            options and plan your application.
          </p>
          <span className="small-note">
            Your enquiry goes directly to our admissions team.
          </span>
        </div>
      )}
      <form onSubmit={submit} className="enquiry-form">
        <div className="form-grid">
          <label>
            Full name
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={160}
              placeholder="Your name"
            />
          </label>
          <label>
            Phone number
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              minLength={7}
              maxLength={32}
              placeholder="Your contact number"
            />
          </label>
          <label>
            Email <span className="muted">(optional)</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
          <label>
            Course or college
            <input
              name="interest"
              defaultValue={interest}
              maxLength={300}
              placeholder="What are you interested in?"
            />
          </label>
        </div>
        {!compact && (
          <label>
            Your question <span className="muted">(optional)</span>
            <textarea
              name="message"
              rows={3}
              maxLength={3000}
              placeholder="Tell us where you need a little guidance."
            />
          </label>
        )}
        <div className="honeypot" aria-hidden="true">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <label className="checkbox-label">
          <input name="consent" type="checkbox" required />
          <span>
            I agree to be contacted about this enquiry. I can ask the team to
            stop contacting me.
          </span>
        </label>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <button className="button" disabled={pending}>
          {pending ? "Sending your enquiry…" : "Request a callback"}
          <ArrowUpRight size={17} />
        </button>
      </form>
    </section>
  );
}
