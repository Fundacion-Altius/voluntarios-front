'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createCompromiso } from '@/modules/retos/api';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import RetosShell from './RetosShell';

export default function NuevoCompromiso() {
  const t = useTranslations('retos');
  const router = useRouter();
  const params = useSearchParams();
  const [solucionId, setSolucionId] = useState(params.get('solucion_id') ?? '');
  const [responsable, setResponsable] = useState('');
  const [contacto, setContacto] = useState('');
  const [fecha, setFecha] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const valid = [solucionId, responsable, contacto, fecha].every((v) => v.trim().length > 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError('');
    try {
      await createCompromiso({
        solucion_id: solucionId.trim(),
        responsable_entidad: responsable.trim(),
        contacto: contacto.trim(),
        fecha_compromiso: fecha,
      });
      router.push('/retos');
    } catch {
      setError(t('errorGuardar'));
      setSaving(false);
    }
  };

  return (
    <RetosShell title={t('compromiso.title')} activeHref="/retos" narrow>
      <Card className="gap-0 rounded-[14px] border-border py-0 shadow-[0_1px_2px_rgb(27_29_42_/_0.06),0_8px_24px_rgb(27_29_42_/_0.05)] dark:shadow-[0_1px_2px_rgb(0_0_0_/_0.35),0_8px_24px_rgb(0_0_0_/_0.25)]">
        <CardHeader className="px-6 pt-6 pb-2">
          <CardTitle className="font-heading text-xl font-bold">{t('compromiso.title')}</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          <form className="space-y-4" onSubmit={(e) => void submit(e)}>
            {error ? <p className="text-destructive">{error}</p> : null}
            <div className="space-y-1.5">
              <Label htmlFor="comp-sol">{t('compromiso.solucionId')}</Label>
              <Input
                id="comp-sol"
                value={solucionId}
                onChange={(e) => setSolucionId(e.target.value)}
                className="h-11 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="comp-resp">{t('compromiso.responsableEntidad')}</Label>
              <Input
                id="comp-resp"
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
                className="h-11 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="comp-contacto">{t('compromiso.contacto')}</Label>
              <Input
                id="comp-contacto"
                value={contacto}
                onChange={(e) => setContacto(e.target.value)}
                className="h-11 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="comp-fecha">{t('compromiso.fecha')}</Label>
              <Input
                id="comp-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="h-11 rounded-[10px] border-[1.5px] border-input bg-card"
                required
              />
            </div>
            <Button type="submit" variant="cta" className="h-12 px-5" disabled={saving || !valid}>
              {t('compromiso.guardar')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </RetosShell>
  );
}
