'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Link, useRouter } from '@/i18n/navigation';
import { createSolucion } from '@/modules/retos/api';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import RetosShell from './RetosShell';

export default function NuevaSolucion() {
  const t = useTranslations('retos');
  const router = useRouter();
  const params = useSearchParams();
  const [retoId, setRetoId] = useState(params.get('reto_id') ?? '');
  const [equipoId, setEquipoId] = useState(params.get('equipo_id') ?? '');
  const [problema, setProblema] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [comoSeImplementa, setComoSeImplementa] = useState('');
  const [composicion, setComposicion] = useState('');
  const [plan, setPlan] = useState('');
  const [responsable, setResponsable] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const valid = [retoId, equipoId, problema, descripcion, comoSeImplementa, composicion, plan, responsable].every(
    (v) => v.trim().length > 0,
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError('');
    try {
      await createSolucion({
        reto_id: retoId.trim(),
        equipo_id: equipoId.trim(),
        problema_abordado: problema.trim(),
        descripcion: descripcion.trim(),
        como_se_implementa: comoSeImplementa.trim(),
        composicion_equipo: composicion.trim(),
        plan_proximo_paso: plan.trim(),
        responsable: responsable.trim(),
      });
      router.push(`/retos/${retoId.trim()}`);
    } catch {
      setError(t('errorGuardar'));
      setSaving(false);
    }
  };

  return (
    <RetosShell
      title={t('solucion.title')}
      activeHref="/retos"
      narrow
      trailing={
        retoId ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-10 border-[1.5px] border-primary bg-card text-primary hover:bg-secondary"
          >
            <Link href={`/retos/${retoId}`}>{t('nav.volverReto')}</Link>
          </Button>
        ) : null
      }
    >
      <Card className="gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
        <CardHeader className="px-6 pt-6 pb-2">
          <CardTitle className="font-heading text-xl font-bold">{t('solucion.title')}</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          <form className="space-y-4" onSubmit={(e) => void submit(e)}>
            {error ? <p className="text-destructive">{error}</p> : null}
            <div className="space-y-1.5">
              <Label htmlFor="sol-reto">{t('solucion.retoId')}</Label>
              <Input
                id="sol-reto"
                value={retoId}
                onChange={(e) => setRetoId(e.target.value)}
                className="h-11 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sol-equipo">{t('solucion.equipoId')}</Label>
              <Input
                id="sol-equipo"
                value={equipoId}
                onChange={(e) => setEquipoId(e.target.value)}
                className="h-11 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sol-problema">{t('solucion.problema')}</Label>
              <Textarea
                id="sol-problema"
                value={problema}
                onChange={(e) => setProblema(e.target.value)}
                className="rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sol-desc">{t('solucion.descripcion')}</Label>
              <Textarea
                id="sol-desc"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className="rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sol-como">{t('solucion.comoSeImplementa')}</Label>
              <Textarea
                id="sol-como"
                value={comoSeImplementa}
                onChange={(e) => setComoSeImplementa(e.target.value)}
                className="rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sol-comp">{t('solucion.composicion')}</Label>
              <Textarea
                id="sol-comp"
                value={composicion}
                onChange={(e) => setComposicion(e.target.value)}
                className="rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sol-plan">{t('solucion.plan')}</Label>
              <Textarea
                id="sol-plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                className="rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sol-resp">{t('solucion.responsable')}</Label>
              <Input
                id="sol-resp"
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
                className="h-11 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <Button type="submit" variant="cta" className="h-12 px-5" disabled={saving || !valid}>
              {t('solucion.guardar')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </RetosShell>
  );
}
