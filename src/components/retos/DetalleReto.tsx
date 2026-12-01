'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Link } from '@/i18n/navigation';
import {
  acceptEvaluacion,
  createEquipo,
  evaluateSolucion,
  getReto,
  linkSurvey,
  listCompromisos,
  listEquipos,
  listEvaluaciones,
  listSoluciones,
  RetosApiError,
  transitionReto,
} from '@/modules/retos/api';
import type {
  CompromisoDto,
  EquipoDto,
  EvaluacionDto,
  RetoDto,
  SolucionDto,
} from '@/modules/retos/types';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useState } from 'react';
import RetoCycleStrip from './RetoCycleStrip';
import RetosShell from './RetosShell';
import { displayRetoTitulo, formatEstadoKey, isEvaluacionAceptada } from './retosFormat';

const RETO_NEXT: Record<string, string | undefined> = {
  propuesto: 'en_progreso',
  en_progreso: 'resuelto',
  resuelto: 'archivado',
};

const KNOWN_ESTADOS = new Set([
  'propuesto',
  'en_progreso',
  'resuelto',
  'archivado',
  'borrador',
  'entregada',
  'aceptada',
  'pendiente',
  'cumplido',
  'en_curso',
]);

const KNOWN_CRITERIOS = new Set([
  'impacto',
  'innovacion',
  'viabilidad',
  'equipo',
  'comunicacion',
  'voz_pueblo',
]);

interface SolucionExtras {
  evaluaciones: EvaluacionDto[];
  compromisos: CompromisoDto[];
}

export default function DetalleReto({ retoId }: { retoId: string }) {
  const t = useTranslations('retos');
  const tEstado = useTranslations('retos.estados');
  const tCriterio = useTranslations('retos.criterios');
  const [reto, setReto] = useState<RetoDto | null>(null);
  const [equipos, setEquipos] = useState<EquipoDto[]>([]);
  const [soluciones, setSoluciones] = useState<SolucionDto[]>([]);
  const [extras, setExtras] = useState<Record<string, SolucionExtras>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [forceReason, setForceReason] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const labelEstado = useCallback(
    (raw: string) => {
      const key = formatEstadoKey(raw);
      return KNOWN_ESTADOS.has(key) ? tEstado(key) : raw;
    },
    [tEstado],
  );

  const labelCriterio = useCallback(
    (raw: string) => {
      const key = formatEstadoKey(raw);
      return KNOWN_CRITERIOS.has(key) ? tCriterio(key) : raw;
    },
    [tCriterio],
  );

  const load = useCallback(async () => {
    setError('');
    try {
      const [r, eq, sol] = await Promise.all([
        getReto(retoId),
        listEquipos(retoId),
        listSoluciones(retoId),
      ]);
      setReto(r);
      setEquipos(eq);
      setSoluciones(sol);
      const entries = await Promise.all(
        sol.map(async (s) => {
          const [evaluaciones, compromisos] = await Promise.all([
            listEvaluaciones(s.id),
            listCompromisos(s.id),
          ]);
          return [s.id, { evaluaciones, compromisos }] as const;
        }),
      );
      setExtras(Object.fromEntries(entries));
    } catch {
      setError(t('error'));
    } finally {
      setLoading(false);
    }
  }, [retoId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
    } catch (e) {
      if (e instanceof RetosApiError && e.status === 403) setError(t('detalle.forbidden'));
      else setError(e instanceof RetosApiError && e.message ? e.message : t('errorAccion'));
    } finally {
      setBusy(false);
    }
  };

  const addEquipo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    await run(async () => {
      await createEquipo(retoId, {
        nombre: nombre.trim(),
        ...(descripcion.trim() ? { descripcion: descripcion.trim() } : {}),
      });
      setNombre('');
      setDescripcion('');
    });
  };

  const cycleProgress = useMemo(() => {
    const allExtras = Object.values(extras);
    return {
      hasEquipo: equipos.length > 0,
      hasSolucion: soluciones.length > 0,
      // Green only after accept — a draft / voz-pending eval keeps Evaluación current.
      hasEvaluacion: allExtras.some((ex) => ex.evaluaciones.some((ev) => isEvaluacionAceptada(ev.status))),
      hasCompromiso: allExtras.some((ex) => ex.compromisos.length > 0),
    };
  }, [equipos.length, soluciones.length, extras]);

  if (loading) return <p className="p-8 text-muted-foreground">{t('loading')}</p>;
  if (!reto) return <p className="p-8 text-destructive">{error || t('error')}</p>;

  const nextEstado = RETO_NEXT[reto.estado];
  const equipoName = (id: string) => equipos.find((e) => e.id === id)?.nombre ?? id;
  const title = displayRetoTitulo(reto.titulo);

  return (
    <RetosShell
      title={title}
      subtitle={reto.descripcion}
      activeHref="/retos"
      trailing={
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary">
            {labelEstado(reto.estado)}
          </Badge>
          {reto.origen_comunitario ? (
            <Badge variant="outline" className="border-border text-muted-foreground">
              {t('listado.origenBadge')}
            </Badge>
          ) : null}
        </div>
      }
    >
      <RetoCycleStrip progress={cycleProgress} />

      {reto.project_id ? (
        <Button asChild className="h-11 bg-cta text-cta-foreground hover:bg-cta/90">
          <Link href={`/portal/proyectos/${reto.project_id}`}>{t('detalle.abrirProyecto')}</Link>
        </Button>
      ) : null}

      {nextEstado ? (
        <Button
          type="button"
          variant="outline"
          className="h-11 border-[1.5px] border-primary bg-card text-primary hover:bg-secondary"
          disabled={busy}
          onClick={() => void run(() => transitionReto(reto.id, nextEstado))}
        >
          {t('detalle.avanzarA', { estado: labelEstado(nextEstado) })}
        </Button>
      ) : null}

      {error ? <p className="text-destructive">{error}</p> : null}

      <Card className="gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
        <CardHeader className="px-6 pt-6 pb-2">
          <CardTitle className="font-heading text-xl font-bold">{t('detalle.equiposTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-6 pb-6">
          <form className="flex flex-wrap gap-2" onSubmit={(e) => void addEquipo(e)}>
            <Input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder={t('detalle.equipoNombre')}
              aria-label={t('detalle.equipoNombre')}
              className="h-11 max-w-xs rounded-[10px] border-[1.5px] border-input bg-card"
              required
            />
            <Input
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder={t('detalle.equipoDescripcion')}
              aria-label={t('detalle.equipoDescripcion')}
              className="h-11 max-w-sm rounded-[10px] border-[1.5px] border-input bg-card"
            />
            <Button
              type="submit"
              variant="outline"
              className="h-11 border-[1.5px] border-primary bg-card text-primary hover:bg-secondary"
              disabled={busy || !nombre.trim()}
            >
              {t('detalle.crearEquipo')}
            </Button>
          </form>
          {equipos.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('detalle.equiposVacio')}</p>
          ) : (
            <ul className="space-y-2">
              {equipos.map((eq) => (
                <li
                  key={eq.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-background/60 p-4 text-sm dark:bg-background/40"
                >
                  <div>
                    <div className="font-medium text-foreground">{eq.nombre}</div>
                    {eq.descripcion ? (
                      <div className="text-muted-foreground">{eq.descripcion}</div>
                    ) : null}
                  </div>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-10 border-[1.5px] border-primary bg-card text-primary hover:bg-secondary"
                  >
                    <Link href={`/retos/nueva-solucion?reto_id=${reto.id}&equipo_id=${eq.id}`}>
                      {t('detalle.nuevaSolucion')}
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
        <CardHeader className="px-6 pt-6 pb-2">
          <CardTitle className="font-heading text-xl font-bold">{t('detalle.solucionesTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-6 pb-6">
          {soluciones.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('detalle.solucionesVacio')}</p>
          ) : (
            soluciones.map((s) => {
              const ex = extras[s.id];
              const latest = ex?.evaluaciones[0];
              return (
                <div
                  key={s.id}
                  className="space-y-3 rounded-[14px] border border-border bg-background/60 p-4 text-sm dark:bg-background/40"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{s.problema_abordado}</span>
                    <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary">
                      {labelEstado(s.estado)}
                    </Badge>
                    <span className="text-muted-foreground">{equipoName(s.equipo_id)}</span>
                  </div>
                  <p className="text-foreground">{s.descripcion}</p>
                  <p className="text-muted-foreground">
                    {t('detalle.responsable')}: {s.responsable}
                  </p>
                  <p className="text-muted-foreground">
                    {s.survey_id ? t('detalle.surveyLinked') : t('detalle.surveyNotLinked')}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-10 border-[1.5px] border-primary bg-card text-primary hover:bg-secondary"
                      disabled={busy || Boolean(s.survey_id)}
                      onClick={() => void run(() => linkSurvey(s.id))}
                    >
                      {t('detalle.vincularSurvey')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="cta"
                      className="h-10 px-4"
                      disabled={busy}
                      onClick={() => void run(() => evaluateSolucion(s.id))}
                    >
                      {t('detalle.evaluar')}
                    </Button>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-10 border-[1.5px] border-primary bg-card text-primary hover:bg-secondary"
                    >
                      <Link href={`/retos/nuevo-compromiso?solucion_id=${s.id}`}>
                        {t('detalle.nuevoCompromiso')}
                      </Link>
                    </Button>
                  </div>

                  {latest ? (
                    <div className="space-y-2 rounded-[14px] bg-muted/70 p-3 dark:bg-muted/50">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{t('detalle.evaluacionTitle')}</span>
                        <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary">
                          {labelEstado(latest.status)}
                        </Badge>
                        <span className="text-muted-foreground">
                          {t('detalle.total')}: {latest.total ?? '—'} · {t('detalle.rubrica')}{' '}
                          {latest.rubric_version}
                        </span>
                      </div>
                      <ul className="space-y-1">
                        {latest.scores.map((sc) => (
                          <li
                            key={sc.criterio}
                            className="flex justify-between gap-2 border-b border-border py-1 last:border-0"
                          >
                            <span>
                              <span className="font-medium text-foreground">{labelCriterio(sc.criterio)}</span>
                              {sc.justificacion ? (
                                <span className="text-muted-foreground">{` — ${sc.justificacion}`}</span>
                              ) : null}
                            </span>
                            <Badge variant="outline" className="border-border text-muted-foreground">
                              {sc.pending ? t('detalle.pendiente') : (sc.score ?? '—')}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                      {latest.voz_pueblo_pending ? (
                        <p className="text-muted-foreground">
                          {t('detalle.vozPending', { count: latest.response_count })}
                        </p>
                      ) : null}
                      {latest.force_closed ? (
                        <p className="text-muted-foreground">
                          {t('detalle.forceClosed', { reason: latest.force_close_reason ?? '—' })}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap items-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="cta"
                          className="h-10 px-4"
                          disabled={busy || latest.voz_pueblo_pending}
                          onClick={() => void run(() => acceptEvaluacion(latest.id))}
                        >
                          {t('detalle.aceptar')}
                        </Button>
                        {latest.voz_pueblo_pending ? (
                          <>
                            <Textarea
                              value={forceReason[latest.id] ?? ''}
                              onChange={(e) =>
                                setForceReason((prev) => ({ ...prev, [latest.id]: e.target.value }))
                              }
                              placeholder={t('detalle.forceMotivo')}
                              aria-label={t('detalle.forceMotivo')}
                              className="max-w-sm rounded-[10px] border-[1.5px] border-input bg-card"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              className="h-10"
                              disabled={busy || !(forceReason[latest.id] ?? '').trim()}
                              onClick={() =>
                                void run(() =>
                                  acceptEvaluacion(latest.id, {
                                    force: true,
                                    reason: (forceReason[latest.id] ?? '').trim(),
                                  }),
                                )
                              }
                            >
                              {t('detalle.forzarCierre')}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {ex && ex.compromisos.length > 0 ? (
                    <div>
                      <div className="font-medium text-foreground">{t('detalle.compromisosTitle')}</div>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                        {ex.compromisos.map((c) => (
                          <li key={c.id}>
                            {c.responsable_entidad} · {c.contacto} · {c.fecha_compromiso} ·{' '}
                            <Badge variant="outline" className="border-border text-muted-foreground">
                              {labelEstado(c.estado)}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </RetosShell>
  );
}
