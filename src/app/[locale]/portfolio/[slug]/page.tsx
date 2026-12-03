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
  piezas: Array<{ title: string; pieza_slug: string; summary: string }>;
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

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-emerald-50/40" data-testid="public-portfolio">
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
        <header className="space-y-3 rounded-xl border bg-white/80 p-6 shadow-sm">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{t("anonimo")}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{data.display_name}</h1>
          {data.bio ? <p className="max-w-2xl text-lg text-foreground/90">{data.bio}</p> : null}
          <div className="flex flex-wrap gap-4 text-sm">
            {data.contact_email ? <span>{data.contact_email}</span> : null}
            {data.whatsapp ? <span>{data.whatsapp}</span> : null}
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button type="button" data-testid="cta-encargos" onClick={ctaEncargo}>
              {t("ctaEncargos")}
            </Button>
            <Button type="button" variant="outline" onClick={() => void copyContact()}>
              {t("copiarContacto")}
            </Button>
            {ctaMsg ? <span className="text-sm text-emerald-700">{ctaMsg}</span> : null}
          </div>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-medium">{t("caseStudies")}</h2>
          {data.piezas.length === 0 ? (
            <p className="rounded-md border border-dashed p-8 text-center text-muted-foreground" data-testid="portfolio-empty">
              {t("vacio")}
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {data.piezas.map((pieza) => (
                <Link
                  key={pieza.pieza_slug}
                  href={`/portfolio/${data.slug}/${pieza.pieza_slug}`}
                  className="block rounded-lg border bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  data-testid={`portfolio-tile-${pieza.pieza_slug}`}
                >
                  <div className="mb-3 aspect-video rounded-md bg-gradient-to-br from-emerald-900 to-slate-800" />
                  <h3 className="font-medium">{pieza.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{pieza.summary}</p>
                </Link>
              ))}
            </div>
          )}
          <p className="border-l-4 border-red-400 bg-red-50 px-3 py-2 text-sm text-red-800">{t("fov")}</p>
        </section>
      </div>
    </main>
  );
}
