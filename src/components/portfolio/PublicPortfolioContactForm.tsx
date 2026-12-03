"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiClient, apiUrl } from "@/lib/apiClient";

type Props = {
  slug: string;
  displayName: string;
  variant?: "light" | "dark";
};

export function PublicPortfolioContactForm({ slug, displayName, variant = "light" }: Props) {
  const t = useTranslations("publicPortfolio");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const dark = variant === "dark";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await apiClient<{ ok: boolean }>(apiUrl(`/api/portfolio/${encodeURIComponent(slug)}/contact`), {
      method: "POST",
      body: JSON.stringify({ name, email, message }),
    });
    setBusy(false);
    if (!res.success) {
      setError(res.error || t("contactError"));
      return;
    }
    setDone(true);
    setName("");
    setEmail("");
    setMessage("");
  }

  return (
    <section
      id="contacto"
      className={
        dark
          ? "rounded-3xl bg-stone-900 px-6 py-10 text-stone-50 shadow-xl md:px-10"
          : "rounded-3xl border border-stone-900/10 bg-white px-6 py-10 shadow-[0_18px_50px_-28px_rgba(28,25,23,0.35)] md:px-10"
      }
      data-testid="portfolio-contact"
    >
      <p
        className={`text-xs font-semibold uppercase tracking-[0.24em] ${dark ? "text-amber-200/90" : "text-amber-900/80"}`}
      >
        {displayName}
      </p>
      <h2 className={`mt-3 max-w-2xl font-serif text-3xl tracking-tight md:text-4xl ${dark ? "" : "text-stone-900"}`}>
        {t("ctaEncargoParecido")}
      </h2>
      <p className={`mt-3 max-w-xl ${dark ? "text-stone-300" : "text-stone-600"}`}>{t("contactFormHint")}</p>

      {done ? (
        <p className={`mt-6 text-sm font-medium ${dark ? "text-emerald-300" : "text-emerald-800"}`} data-testid="contact-success">
          {t("contactSuccess")}
        </p>
      ) : (
        <form className="mt-6 grid max-w-xl gap-4" onSubmit={(e) => void onSubmit(e)} data-testid="contact-form">
          <label className="grid gap-1.5 text-sm">
            <span className={dark ? "text-stone-300" : "text-stone-700"}>{t("contactName")}</span>
            <Input
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={dark ? "border-stone-600 bg-stone-950/40 text-stone-50" : "bg-white"}
              data-testid="contact-name"
              autoComplete="name"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className={dark ? "text-stone-300" : "text-stone-700"}>{t("contactEmail")}</span>
            <Input
              required
              type="email"
              maxLength={200}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={dark ? "border-stone-600 bg-stone-950/40 text-stone-50" : "bg-white"}
              data-testid="contact-email"
              autoComplete="email"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className={dark ? "text-stone-300" : "text-stone-700"}>{t("contactMessage")}</span>
            <Textarea
              required
              minLength={10}
              maxLength={4000}
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={dark ? "border-stone-600 bg-stone-950/40 text-stone-50" : "bg-white"}
              data-testid="contact-message"
            />
          </label>
          {error ? (
            <p className="text-sm text-red-400" data-testid="contact-error">
              {error}
            </p>
          ) : null}
          <div>
            <Button
              type="submit"
              disabled={busy}
              className={dark ? "bg-amber-500 text-stone-950 hover:bg-amber-400" : "bg-stone-900 text-stone-50 hover:bg-stone-800"}
              data-testid="cta-encargos"
            >
              {busy ? t("contactSending") : t("ctaEncargos")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
