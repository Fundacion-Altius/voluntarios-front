"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PublicPortfolioChrome } from "@/components/portfolio/PublicPortfolioChrome";
import { PublicPortfolioContactForm } from "@/components/portfolio/PublicPortfolioContactForm";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

interface CaseSection {
  id: string;
  title: string;
  body: string;
  image_url?: string | null;
}

interface PublicPieza {
  slug: string;
  display_name: string;
  pieza_slug: string;
  title: string;
  summary: string;
  content: string;
  cover_url: string | null;
  gallery_urls: string[];
  sections: CaseSection[];
}

function renderBody(body: string) {
  // Explicit stone ink for cream light + real dark FOV (avoid theme foreground bleed).
  return body.split(/\n\n+/).map((para) => {
    const trimmed = para.trim();
    if (!trimmed) return null;
    const stripMd = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1");
    if (/^\d+\.\s/m.test(trimmed)) {
      const items = trimmed.split("\n").filter(Boolean);
      return (
        <ol
          key={trimmed.slice(0, 24)}
          className="list-decimal space-y-2 pl-5 text-base leading-relaxed text-stone-700 dark:text-stone-300"
        >
          {items.map((item) => (
            <li key={item}>{stripMd(item.replace(/^\d+\.\s*/, ""))}</li>
          ))}
        </ol>
      );
    }
    if (trimmed.startsWith("- ")) {
      const items = trimmed.split("\n").filter(Boolean);
      return (
        <ul
          key={trimmed.slice(0, 24)}
          className="list-disc space-y-2 pl-5 text-base leading-relaxed text-stone-700 dark:text-stone-300"
        >
          {items.map((item) => (
            <li key={item}>{stripMd(item.replace(/^-\s*/, ""))}</li>
          ))}
        </ul>
      );
    }
    return (
      <p key={trimmed.slice(0, 24)} className="text-base leading-relaxed text-stone-700 md:text-lg dark:text-stone-300">
        {stripMd(trimmed)}
      </p>
    );
  });
}

export default function PublicPiezaPage() {
  const t = useTranslations("publicPortfolio");
  const params = useParams();
  const slug = String(params.slug || "");
  const pieza = String(params.pieza || "");
  const [data, setData] = useState<PublicPieza | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await apiClient<PublicPieza>(
        apiUrl(`/api/portfolio/${encodeURIComponent(slug)}/piezas/${encodeURIComponent(pieza)}`),
      );
      if (cancelled) return;
      if (!res.success) {
        setError(res.error || t("piezaNotFound"));
        setData(null);
        return;
      }
      setData(res.data);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [slug, pieza, t]);

  if (error) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <PublicPortfolioChrome />
        <p className="text-destructive" data-testid="pieza-not-found">
          {error}
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link href={`/portfolio/${slug}`}>{t("volverGrid")}</Link>
        </Button>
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

  const cover = data.cover_url || data.gallery_urls?.[0] || null;
  const sections = data.sections?.length
    ? data.sections
    : [{ id: "body", title: t("caseStudy"), body: data.content, image_url: cover }];

  return (
    <main
      className="min-h-screen bg-[#f6f1ea] text-stone-900 dark:bg-stone-950 dark:text-stone-50"
      data-testid="public-pieza-detail"
    >
      <PublicPortfolioChrome />
      <header className="relative isolate min-h-[58vh] overflow-hidden bg-stone-900 text-stone-50">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="absolute inset-0 size-full object-cover" />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/55 to-stone-900/20" />
        <div className="relative mx-auto flex min-h-[58vh] max-w-5xl flex-col justify-end gap-4 px-4 pb-12 pt-24">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-200/90">{t("caseStudy")}</p>
          <h1 className="max-w-3xl font-serif text-4xl leading-tight tracking-tight md:text-5xl">{data.title}</h1>
          <p className="max-w-2xl text-lg text-stone-200/95 md:text-xl">{data.summary}</p>
          <p className="text-sm text-stone-300">
            {data.display_name} · /portfolio/{data.slug}/{data.pieza_slug}
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-16 px-4 py-14">
        {sections.map((section, index) => (
          <section
            key={section.id}
            className={`grid items-center gap-8 md:grid-cols-2 ${index % 2 === 1 ? "md:[&>*:first-child]:order-2" : ""}`}
            data-testid={`case-section-${section.id}`}
          >
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-800/80 dark:text-amber-200/80">
                {String(index + 1).padStart(2, "0")}
              </p>
              <h2 className="font-serif text-3xl tracking-tight text-stone-900 dark:text-stone-50">{section.title}</h2>
              <div className="space-y-4">{renderBody(section.body)}</div>
            </div>
            <div className="overflow-hidden rounded-2xl bg-stone-200 shadow-[0_24px_60px_-28px_rgba(28,25,23,0.55)] dark:bg-stone-800 dark:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)]">
              {section.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={section.image_url} alt="" className="aspect-[4/3] w-full object-cover" />
              ) : (
                <div className="aspect-[4/3] bg-gradient-to-br from-stone-800 via-amber-900 to-stone-700" />
              )}
            </div>
          </section>
        ))}

        {data.gallery_urls?.length ? (
          <section className="space-y-5" data-testid="case-gallery">
            <h2 className="font-serif text-3xl tracking-tight">{t("gallery")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {data.gallery_urls.map((url) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={url}
                  src={url}
                  alt=""
                  className="aspect-video w-full rounded-xl object-cover shadow-sm"
                />
              ))}
            </div>
          </section>
        ) : null}

        <PublicPortfolioContactForm slug={data.slug} displayName={data.display_name} emphasis="inverse" />

        <div className="flex justify-start">
          <Button
            asChild
            variant="outline"
            className="border-stone-400 bg-white/70 dark:border-stone-600 dark:bg-stone-900/70 dark:text-stone-50"
          >
            <Link href={`/portfolio/${data.slug}`} data-testid="pieza-volver-grid">
              {t("volverGrid")}
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
