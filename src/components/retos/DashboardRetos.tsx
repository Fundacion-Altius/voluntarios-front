'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getRetosDashboard } from '@/modules/retos/api';
import type { DashboardDto } from '@/modules/retos/types';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import RetosShell from './RetosShell';
import { formatEstadoKey } from './retosFormat';

const pct = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);

const KNOWN_CRITERIOS = new Set([
  'impacto',
  'innovacion',
  'viabilidad',
  'equipo',
  'comunicacion',
  'voz_pueblo',
]);

function ProgressBar({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'cta' }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div
      className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuenow={width}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ease-out ${
          tone === 'cta' ? 'bg-cta' : 'bg-primary'
        }`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export default function DashboardRetos() {
  const t = useTranslations('retos');
  const tCriterio = useTranslations('retos.criterios');
  const [data, setData] = useState<DashboardDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getRetosDashboard()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {
        if (!cancelled) setError(t('error'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  const labelCriterio = (raw: string) => {
    const key = formatEstadoKey(raw);
    return KNOWN_CRITERIOS.has(key) ? tCriterio(key) : raw;
  };

  if (loading) return <p className="p-8 text-muted-foreground">{t('loading')}</p>;
  if (!data) return <p className="p-8 text-destructive">{error || t('error')}</p>;

  const c = data.completion_rate;
  const solPct = pct(c.soluciones_entregadas, c.soluciones_total);
  const compPct = pct(c.compromisos_cumplidos, c.compromisos_total);

  return (
    <RetosShell
      title={t('dashboard.title')}
      subtitle={t('dashboard.subtitle')}
      activeHref="/retos/dashboard"
    >
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
          <CardHeader className="px-6 pt-6 pb-2">
            <CardTitle className="font-heading text-xl font-bold">{t('dashboard.completionTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 text-sm">
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-foreground">{t('dashboard.solucionesEntregadas')}</span>
                <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary tabular-nums">
                  {c.soluciones_entregadas}/{c.soluciones_total} ({solPct}%)
                </Badge>
              </div>
              <ProgressBar value={solPct} tone={solPct > 0 && solPct < 100 ? 'cta' : 'brand'} />
            </div>
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-foreground">{t('dashboard.compromisosCumplidos')}</span>
                <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary tabular-nums">
                  {c.compromisos_cumplidos}/{c.compromisos_total} ({compPct}%)
                </Badge>
              </div>
              <ProgressBar value={compPct} />
            </div>
          </CardContent>
        </Card>

        <Card className="gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
          <CardHeader className="px-6 pt-6 pb-2">
            <CardTitle className="font-heading text-xl font-bold">{t('dashboard.meansTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <ul className="space-y-1 text-sm">
              {Object.entries(data.criterio_means).map(([criterio, mean]) => (
                <li
                  key={criterio}
                  className="flex justify-between gap-2 border-b border-border py-2 last:border-0"
                >
                  <span className="text-foreground">{labelCriterio(criterio)}</span>
                  <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary tabular-nums">
                    {mean == null ? '—' : mean.toFixed(2)}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
        <CardHeader className="px-6 pt-6 pb-2">
          <CardTitle className="font-heading text-xl font-bold">{t('dashboard.rankingTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          {data.ranking.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('dashboard.rankingVacio')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>{t('dashboard.colSolucion')}</TableHead>
                  <TableHead className="text-right">{t('dashboard.colTotal')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.ranking.map((r, i) => (
                  <TableRow key={r.solucion_id}>
                    <TableCell className="tabular-nums text-muted-foreground">{i + 1}</TableCell>
                    <TableCell>{r.titulo ?? r.solucion_id}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium">{r.total}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
        <CardHeader className="px-6 pt-6 pb-2">
          <CardTitle className="font-heading text-xl font-bold">{t('dashboard.surveysPendingTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          {data.surveys_pending.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('dashboard.surveysPendingVacio')}</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {data.surveys_pending.map((s) => (
                <li
                  key={s.solucion_id}
                  className="flex justify-between gap-2 border-b border-border py-2 last:border-0"
                >
                  <span className="truncate text-foreground">{s.solucion_id}</span>
                  <Badge variant="outline" className="border-border text-muted-foreground">
                    {t('dashboard.respuestas', { count: s.response_count })}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </RetosShell>
  );
}
