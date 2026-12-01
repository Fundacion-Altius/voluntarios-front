'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Link } from '@/i18n/navigation';
import { createReto, getRetosStatus, listRetos } from '@/modules/retos/api';
import type { RetoDto } from '@/modules/retos/types';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import RetosShell from './RetosShell';
import { displayRetoTitulo, formatEstadoKey } from './retosFormat';

const KNOWN_ESTADOS = new Set(['propuesto', 'en_progreso', 'resuelto', 'archivado']);

function useEstadoLabel() {
  const t = useTranslations('retos.estados');
  return (raw: string) => {
    const key = formatEstadoKey(raw);
    return KNOWN_ESTADOS.has(key) ? t(key) : raw;
  };
}

export default function ListadoRetos() {
  const t = useTranslations('retos');
  const estadoLabel = useEstadoLabel();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [retos, setRetos] = useState<RetoDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [origenComunitario, setOrigenComunitario] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nuevoOpen, setNuevoOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const status = await getRetosStatus();
      setEnabled(status.enabled);
      if (!status.enabled) return;
      setRetos(await listRetos());
    } catch {
      setError(t('error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !descripcion.trim()) return;
    setSaving(true);
    setError('');
    try {
      await createReto({
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        origen_comunitario: origenComunitario,
      });
      setTitulo('');
      setDescripcion('');
      setOrigenComunitario(false);
      setNuevoOpen(false);
      setRetos(await listRetos());
    } catch {
      setError(t('errorGuardar'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="p-8 text-muted-foreground">{t('loading')}</p>;
  }

  if (enabled === false) {
    return (
      <RetosShell title={t('listado.title')} activeHref="/retos">
        <p className="text-muted-foreground">{t('disabled')}</p>
      </RetosShell>
    );
  }

  return (
    <RetosShell title={t('listado.title')} subtitle={t('listado.subtitle')} activeHref="/retos">
      {error ? <p className="text-destructive">{error}</p> : null}

      {retos.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-border bg-muted/60 px-5 py-8 text-muted-foreground dark:bg-muted/40">
          {t('listado.vacio')}
        </p>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {retos.map((r) => {
            const isDemo = /^DEMO_RETOS_COMUNITARIOS:/i.test(r.titulo);
            return (
              <li key={r.id}>
                <Card className="h-full gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
                  <CardContent className="flex h-full flex-col gap-4 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="font-heading text-xl font-bold tracking-[-0.01em] text-foreground">
                        {displayRetoTitulo(r.titulo)}
                      </h2>
                      <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary">
                        {estadoLabel(r.estado)}
                      </Badge>
                    </div>
                    <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{r.descripcion}</p>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-2">
                        {r.origen_comunitario ? (
                          <Badge
                            variant="outline"
                            className="border-border text-muted-foreground"
                          >
                            {t('listado.origenBadge')}
                          </Badge>
                        ) : null}
                        {isDemo ? (
                          <Badge variant="outline" className="border-border text-muted-foreground">
                            {t('listado.demoBadge')}
                          </Badge>
                        ) : null}
                      </div>
                      <Button asChild variant="cta" className="h-11 px-5">
                        <Link href={`/retos/${r.id}`}>{t('listado.verDetalle')}</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Collapsible open={nuevoOpen} onOpenChange={setNuevoOpen}>
        <div className="rounded-[14px] border border-dashed border-input bg-muted/50 p-4 dark:bg-muted/30">
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="h-11 w-full justify-between px-2 text-base font-semibold text-primary hover:bg-secondary hover:text-secondary-foreground"
            >
              <span>{nuevoOpen ? '−' : '+'} {t('listado.nuevoToggle')}</span>
              <ChevronDown
                className={`size-4 transition-transform ${nuevoOpen ? 'rotate-180' : ''}`}
                aria-hidden
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3">
            <form className="space-y-3" onSubmit={(e) => void submit(e)}>
              <Input
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder={t('listado.tituloPlaceholder')}
                aria-label={t('listado.tituloPlaceholder')}
                className="h-11 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
              <Textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder={t('listado.descripcionPlaceholder')}
                aria-label={t('listado.descripcionPlaceholder')}
                className="min-h-24 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={origenComunitario}
                  onChange={(e) => setOrigenComunitario(e.target.checked)}
                  className="size-4 accent-primary"
                />
                {t('listado.origenComunitario')}
              </label>
              <Button
                type="submit"
                variant="cta"
                className="h-12 px-5"
                disabled={saving || !titulo.trim() || !descripcion.trim()}
              >
                {t('listado.crear')}
              </Button>
            </form>
          </CollapsibleContent>
        </div>
      </Collapsible>
    </RetosShell>
  );
}
