"use client";

import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";

export function SubmissionForm({
  kind,
  path,
}: {
  kind: "pg" | "review" | "comment";
  path: string;
}) {
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const fields =
      kind === "pg"
        ? ["property_name", "city", "address", "rent", "description"]
        : kind === "review"
          ? ["message", "rating"]
          : ["message"];
    try {
      await api("public/submissions/", {
        method: "POST",
        body: JSON.stringify({
          kind,
          source_page: path,
          author_name: form.get("author_name"),
          email: form.get("email") || "",
          phone: form.get("phone") || "",
          consent: form.get("consent") === "on",
          payload: Object.fromEntries(
            fields.map((key) => [key, form.get(key)]),
          ),
        }),
      });
      setSent(true);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setPending(false);
    }
  }
  if (sent)
    return (
      <section className="panel form-success" role="status">
        <h2>Thank you for sharing.</h2>
        <p>
          Your submission is with our team for review. Property listings are
          checked before publication.
        </p>
      </section>
    );
  return (
    <section className="panel submission-form">
      <span className="eyebrow">
        {kind === "pg"
          ? "Make room for a new chapter"
          : "Share your experience"}
      </span>
      <h2>
        {kind === "pg"
          ? "Register your PG or hostel"
          : kind === "review"
            ? "Write a college review"
            : "Join the conversation"}
      </h2>
      <p className="small-note">
        {kind === "pg"
          ? "Share accurate property details. Our team will review the listing and contact you before publishing it."
          : "Share useful, first-hand information. Your name and message may be published after moderation; contact details remain private."}
      </p>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label>
            {kind === "pg" ? "Contact name" : "Your name"}
            <input
              name="author_name"
              required
              maxLength={160}
              autoComplete="name"
            />
          </label>
          <label>
            Email <span className="muted">(optional)</span>
            <input name="email" type="email" autoComplete="email" />
          </label>
          {kind === "pg" && (
            <>
              <label>
                Contact phone
                <input name="phone" type="tel" required />
              </label>
              <label>
                Property name
                <input name="property_name" required maxLength={160} />
              </label>
              <label>
                City
                <input name="city" required maxLength={120} />
              </label>
              <label>
                Monthly rent (₹)
                <input
                  type="number"
                  name="rent"
                  min={1}
                  max={999999}
                  required
                />
              </label>
            </>
          )}
          {kind === "review" && (
            <label>
              Your rating
              <select name="rating" required>
                <option value="">Choose a rating</option>
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>
                    {rating} / 5
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {kind === "pg" && (
          <label>
            Complete address
            <input name="address" required maxLength={500} />
          </label>
        )}
        <label>
          {kind === "pg"
            ? "Rooms, amenities, house rules, and rent inclusions"
            : "Your message"}
          <textarea
            name={kind === "pg" ? "description" : "message"}
            rows={5}
            minLength={10}
            maxLength={5000}
            required
          />
        </label>
        <label className="checkbox-label">
          <input name="consent" type="checkbox" required />
          <span>
            I confirm this information is accurate to the best of my knowledge
            and agree to its review and publication. I agree to be contacted
            about this submission.
          </span>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button" disabled={pending}>
          {pending ? "Sending…" : "Submit for review"}
        </button>
      </form>
    </section>
  );
}
