"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, ArrowLeft, LockKeyhole } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { Brand } from "@/components/public/Brand";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await api("auth/login/", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      router.replace("/dashboard");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setPending(false);
    }
  }
  return (
    <main id="main-content" className="login-page">
      <div className="login-brand">
        <Link href="/" aria-label="Aao College home">
          <Brand />
        </Link>
        <span>TEAM WORKSPACE</span>
      </div>
      <div className="login-panel panel">
        <span className="login-lock">
          <LockKeyhole size={23} />
        </span>
        <span className="eyebrow">A little clarity for your workday</span>
        <h1>Welcome back.</h1>
        <p>Sign in to your admissions workspace.</p>
        <form onSubmit={submit}>
          <label>
            Email address
            <input
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder="you@aaocollege.com"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Your password"
            />
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="button" disabled={pending}>
            {pending ? "Signing you in…" : "Sign in"}
            <ArrowRight size={16} />
          </button>
        </form>
        <p className="small-note">
          Need access? Ask your administrator to create your team account.
        </p>
      </div>
      <Link className="text-link" href="/">
        <ArrowLeft size={15} />
        Back to the website
      </Link>
    </main>
  );
}
