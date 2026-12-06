"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/app/auth/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { apiClient, apiUrl } from "@/lib/apiClient";

interface PortfolioPieza {
  submission_id: string;
  assignment_id: string;
  title: string;
  pieza_slug: string;
  ready: boolean;
  published: boolean;
}

interface MyPortfolio {
  profile: { slug: string; display_name: string; bio: string };
  public_url_path: string;
  piezas: PortfolioPieza[];
}

export default function PortalPortfolioPage() {
  const t = useTranslations("portal.portfolio");
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [data, setData] = useState<MyPortfolio | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setError("");
    const res = await apiClient<MyPortfolio>(apiUrl("/api/portfolio/me"));
    if (!res.success) {
      setError(res.error || t("errorCargar"));
      setData(null);
      return;
    }
    setData(res.data);
  }, [t]);

  useEffect(() => {
    if (!isAuthenticated) return;
    void load();
  }, [isAuthenticated, load]);

  async function togglePublish(pieza: PortfolioPieza, published: boolean) {
    setBusyId(pieza.submission_id);
    setError("");
    const res = await apiClient<{ published: boolean }>(
      apiUrl(`/api/portfolio/submissions/${pieza.submission_id}/publish`),
      { method: "POST", body: JSON.stringify({ published }) },
    );
    setBusyId(null);
    if (!res.success) {
      setError(res.error || t("errorPublicar"));
      return;
    }
    await load();
  }

  async function copyLink() {
    if (!data) return;
    const url = `${window.location.origin}${data.public_url_path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError(t("errorCopiar"));
    }
  }

  if (authLoading) return <p className="p-6 text-muted-foreground">{t("cargando")}</p>;
  if (!isAuthenticated) return <p className="p-6 text-muted-foreground">{t("loginRequerido")}</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6" data-testid="mi-portfolio">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t("titulo")}</h1>
        <p className="text-muted-foreground">{t("subtitulo")}</p>
      </header>

      {data ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/30 p-3 font-mono text-sm">
          <span data-testid="portfolio-slug-path">{data.public_url_path}</span>
          <Button type="button" variant="outline" size="sm" onClick={copyLink} data-testid="copy-portfolio-link">
            {copied ? t("copiado") : t("copiarEnlace")}
          </Button>
          <Button type="button" variant="ghost" size="sm" asChild>
            <Link href={data.public_url_path}>{t("verPublico")}</Link>
          </Button>
        </div>
      ) : null}

      <p className="rounded-md border border-dashed bg-emerald-50/60 p-3 text-sm text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
        {t("noBloquea")}
      </p>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <ul className="space-y-3">
        {(data?.piezas || []).map((pieza) => (
          <li
            key={pieza.submission_id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-4"
            data-testid={`portfolio-pieza-${pieza.pieza_slug}`}
          >
            <div className="space-y-1">
              <h2 className="font-medium">{pieza.title}</h2>
              <div className="flex flex-wrap gap-2">
                <Badge variant={pieza.ready ? "default" : "secondary"}>
                  {pieza.ready ? t("ready") : t("noReady")}
                </Badge>
                <Badge variant="outline">{pieza.published ? t("publicada") : t("privada")}</Badge>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {pieza.published ? (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busyId === pieza.submission_id}
                  data-testid="unpublish-pieza"
                  onClick={() => void togglePublish(pieza, false)}
                >
                  {t("despublicar")}
                </Button>
              ) : pieza.ready ? (
                <Button
                  type="button"
                  disabled={busyId === pieza.submission_id}
                  data-testid="publish-pieza"
                  onClick={() => void togglePublish(pieza, true)}
                >
                  {t("publicar")}
                </Button>
              ) : (
                <Button type="button" variant="outline" disabled>
                  {t("soloReady")}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {!data?.piezas?.length && !error ? (
        <p className="text-muted-foreground">{t("vacio")}</p>
      ) : null}
    </div>
  );
}
