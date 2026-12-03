"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

interface PublicPieza {
  slug: string;
  display_name: string;
  pieza_slug: string;
  title: string;
  summary: string;
  content: string;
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
        <p className="text-muted-foreground">{t("cargando")}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-emerald-50/40" data-testid="public-pieza-detail">
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="flex aspect-video flex-col justify-end rounded-xl bg-gradient-to-br from-emerald-900 to-slate-800 p-6 text-emerald-50">
          <p className="text-xs uppercase tracking-widest opacity-80">{t("caseStudy")}</p>
          <h1 className="mt-2 text-2xl font-semibold">{data.title}</h1>
        </div>
        <div className="space-y-4 rounded-xl border bg-white/90 p-6 shadow-sm">
          <p className="text-sm text-muted-foreground">
            /portfolio/{data.slug}/{data.pieza_slug}
          </p>
          <p className="text-lg">{data.summary}</p>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/20 p-3 text-sm">
            {data.content}
          </pre>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href={`/portfolio/${data.slug}`}>{t("ctaEncargoParecido")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/portfolio/${data.slug}`}>{t("volverGrid")}</Link>
            </Button>
          </div>
          <p className="border-l-4 border-red-400 bg-red-50 px-3 py-2 text-sm text-red-800">{t("fovDetail")}</p>
        </div>
      </div>
    </main>
  );
}
