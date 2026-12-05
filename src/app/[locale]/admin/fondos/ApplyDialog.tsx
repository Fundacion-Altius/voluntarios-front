'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fundOpportunityApi, type FundOpportunity } from '@/lib/api/fundOpportunityApi';
import { useRouter } from '@/i18n/navigation';

interface ApplyDialogProps {
  opportunity: FundOpportunity | null;
  onClose: () => void;
}

/** «Solicitar»: creates a grant in «Descubierta» from a call and opens it (V-03). */
export function ApplyDialog({ opportunity, onClose }: ApplyDialogProps) {
  const t = useTranslations('admin.fondos');
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!opportunity) return;
    setIsCreating(true);
    setError(null);
    try {
      const result = await fundOpportunityApi.apply(opportunity.id);
      if (result.success) router.push(`/admin/grants/${result.data.id}`);
      else setError(result.error || t('errorAplicar'));
    } catch {
      setError(t('errorAplicar'));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog open={opportunity !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('solicitarTitulo')}</DialogTitle>
          <DialogDescription>{opportunity?.name}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{t('solicitarDescripcion')}</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isCreating}>
            {t('cancelar')}
          </Button>
          <Button onClick={handleCreate} disabled={isCreating}>
            {isCreating ? t('solicitando') : t('crearSubvencion')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
