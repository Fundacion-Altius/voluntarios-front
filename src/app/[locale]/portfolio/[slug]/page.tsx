"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PublicPortfolioChrome } from "@/components/portfolio/PublicPortfolioChrome";
import { PublicPortfolioContactForm } from "@/components/portfolio/PublicPortfolioContactForm";
import { Link } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

interface PublicPortfolio {
  slug: string;
  display_name: string;
  bio: string;
  piezas: Array<{ title: string; pieza_slug: string; summary: string; cover_url: string | null }>;
}

export default function PublicPortfolioPage() {
  const t = useTranslations("publicPortfolio");
  const params = useParams();
  const slug = String(params.slug || "");
  const [data, setData] = useState<PublicPortfolio | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await apiClient<PublicPortfolio>(apiUrl(`/api/portfolio/${encodeURIComponent(slug)}`));
      if (cancelled) return;
      if (!res.success) {
        setError(res.error || t("notFound"));
        setData(null);
        return;
      }
      setData(res.data);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [slug, t]);

  if (error) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <PublicPortfolioChrome />
        <p className="text-destructive" data-testid="portfolio-not-found">
          {error}
        </p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <PublicPortfolioChrome />
        <p className="text-muted-foreground">{t("cargando")}</p>
      </main>
    );
  }

  const heroCover = data.piezas.find((p) => p.cover_url)?.cover_url || null;

  return (
    <main
      className="min-h-screen bg-[#f6f1ea] text-stone-900 dark:bg-stone-950 dark:text-stone-50"
      data-testid="public-portfolio"
    >
      <PublicPortfolioChrome />
      <header className="relative isolate overflow-hidden border-b border-stone-900/10 dark:border-stone-100/10">
        {heroCover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={heroCover} alt="" className="absolute inset-0 size-full object-cover opacity-35 dark:opacity-45" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-stone-900 via-amber-950 to-stone-800 opacity-90" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#f6f1ea] via-[#f6f1ea]/92 to-[#f6f1ea]/55 dark:from-stone-950 dark:via-stone-950/90 dark:to-stone-950/40" />
        <div className="relative mx-auto max-w-5xl space-y-5 px-4 py-16 md:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-900/80 dark:text-amber-200/90">
            {t("anonimo")}
          </p>
          <h1 className="font-serif text-5xl tracking-tight md:text-6xl">{data.display_name}</h1>
          {data.bio ? (
            <p className="max-w-2xl text-lg text-stone-700 md:text-xl dark:text-stone-300">{data.bio}</p>
          ) : null}
          <div className="pt-2">
            <a
              href="#contacto"
              className="inline-flex h-10 items-center justify-center rounded-md bg-stone-900 px-4 text-sm font-medium text-stone-50 hover:bg-stone-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
              data-testid="cta-encargos-jump"
            >
              {t("ctaEncargos")}
            </a>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl space-y-6 px-4 py-12">
        <h2 className="font-serif text-3xl tracking-tight">{t("caseStudies")}</h2>
        {data.piezas.length === 0 ? (
          <p
            className="rounded-md border border-dashed border-stone-400 p-8 text-center text-stone-600 dark:border-stone-600 dark:text-stone-300"
            data-testid="portfolio-empty"
          >
            {t("vacio")}
          </p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            {data.piezas.map((pieza) => (
              <Link
                key={pieza.pieza_slug}
                href={`/portfolio/${data.slug}/${pieza.pieza_slug}`}
                className="group overflow-hidden rounded-2xl bg-white shadow-[0_18px_50px_-28px_rgba(28,25,23,0.45)] transition hover:-translate-y-1 dark:bg-stone-900 dark:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)]"
                data-testid={`portfolio-tile-${pieza.pieza_slug}`}
              >
                <div className="aspect-[16/10] overflow-hidden bg-stone-200 dark:bg-stone-800">
                  {pieza.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pieza.cover_url}
                      alt=""
                      className="size-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="size-full bg-gradient-to-br from-stone-800 via-amber-900 to-stone-700" />
                  )}
                </div>
                <div className="space-y-2 p-5">
                  <h3 className="font-serif text-2xl tracking-tight">{pieza.title}</h3>
                  <p className="line-clamp-3 text-sm leading-relaxed text-stone-600 dark:text-stone-300">{pieza.summary}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="mx-auto max-w-5xl px-4 pb-16">
        <PublicPortfolioContactForm slug={data.slug} displayName={data.display_name} />
      </div>
    </main>
  );
}
