"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

interface PublicPortfolio {
  slug: string;
  display_name: string;
  bio: string;
  contact_email: string;
  whatsapp: string | null;
  piezas: Array<{ title: string; pieza_slug: string; summary: string; cover_url: string | null }>;
}

export default function PublicPortfolioPage() {
  const t = useTranslations("publicPortfolio");
  const params = useParams();
  const slug = String(params.slug || "");
  const [data, setData] = useState<PublicPortfolio | null>(null);
  const [error, setError] = useState("");
  const [ctaMsg, setCtaMsg] = useState("");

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

  function ctaEncargo() {
    if (!data) return;
    if (data.whatsapp) {
      window.open(`https://wa.me/${data.whatsapp.replace(/\D/g, "")}`, "_blank", "noopener,noreferrer");
      setCtaMsg(t("ctaWhatsapp"));
      return;
    }
    if (data.contact_email) {
      window.location.href = `mailto:${data.contact_email}?subject=${encodeURIComponent(t("ctaMailSubject"))}`;
      setCtaMsg(t("ctaMailto"));
    }
  }

  async function copyContact() {
    if (!data?.contact_email) return;
    try {
      await navigator.clipboard.writeText(data.contact_email);
      setCtaMsg(t("contactoCopiado"));
    } catch {
      setCtaMsg("");
    }
  }

  if (error) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <p className="text-destructive" data-testid="portfolio-not-found">
          {error}
        </p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <p className="text-muted-foreground">{t("cargando")}</p>
      </main>
    );
  }

  const heroCover = data.piezas.find((p) => p.cover_url)?.cover_url || null;

  return (
    <main className="min-h-screen bg-[#f6f1ea] text-stone-900" data-testid="public-portfolio">
      <header className="relative isolate overflow-hidden border-b border-stone-900/10">
        {heroCover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={heroCover} alt="" className="absolute inset-0 size-full object-cover opacity-35" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-stone-900 via-amber-950 to-stone-800 opacity-90" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#f6f1ea] via-[#f6f1ea]/92 to-[#f6f1ea]/55" />
        <div className="relative mx-auto max-w-5xl space-y-5 px-4 py-16 md:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-900/80">{t("anonimo")}</p>
          <h1 className="font-serif text-5xl tracking-tight md:text-6xl">{data.display_name}</h1>
          {data.bio ? <p className="max-w-2xl text-lg text-stone-700 md:text-xl">{data.bio}</p> : null}
          <div className="flex flex-wrap gap-4 text-sm text-stone-600">
            {data.contact_email ? <span>{data.contact_email}</span> : null}
            {data.whatsapp ? <span>{data.whatsapp}</span> : null}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button type="button" className="bg-stone-900 text-stone-50 hover:bg-stone-800" data-testid="cta-encargos" onClick={ctaEncargo}>
              {t("ctaEncargos")}
            </Button>
            <Button type="button" variant="outline" className="border-stone-400 bg-white/70" onClick={() => void copyContact()}>
              {t("copiarContacto")}
            </Button>
            {ctaMsg ? <span className="text-sm text-emerald-800">{ctaMsg}</span> : null}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl space-y-6 px-4 py-12">
        <h2 className="font-serif text-3xl tracking-tight">{t("caseStudies")}</h2>
        {data.piezas.length === 0 ? (
          <p className="rounded-md border border-dashed border-stone-400 p-8 text-center text-stone-600" data-testid="portfolio-empty">
            {t("vacio")}
          </p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            {data.piezas.map((pieza) => (
              <Link
                key={pieza.pieza_slug}
                href={`/portfolio/${data.slug}/${pieza.pieza_slug}`}
                className="group overflow-hidden rounded-2xl bg-white shadow-[0_18px_50px_-28px_rgba(28,25,23,0.45)] transition hover:-translate-y-1"
                data-testid={`portfolio-tile-${pieza.pieza_slug}`}
              >
                <div className="aspect-[16/10] overflow-hidden bg-stone-200">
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
                  <p className="line-clamp-3 text-sm leading-relaxed text-stone-600">{pieza.summary}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
