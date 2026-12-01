'use client';

import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiClient, apiUrl } from '@/lib/apiClient';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

export const CAMPUS_ROLES = ['mobilizer', 'innovator', 'orchestrator'] as const;
export type CampusRole = (typeof CAMPUS_ROLES)[number];

/** Product label: Movilizador — never "Agitador". */
export function campusRoleLabel(role: CampusRole, t: (key: string) => string): string {
  return t(`roles.${role}`);
}

export default function CampusChangeRoleSelect({
  value,
  onSaved,
}: {
  value?: CampusRole | null;
  onSaved?: (role: CampusRole) => void;
}) {
  const t = useTranslations('campus.changeRole');
  const [role, setRole] = useState<CampusRole | ''>(value ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (value) setRole(value);
  }, [value]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await apiClient<{ campus_change_role: CampusRole | null }>(
        apiUrl('/api/users/me/campus-role'),
      );
      if (cancelled || !result.success) return;
      if (result.data.campus_change_role) setRole(result.data.campus_change_role);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const save = async (next: CampusRole) => {
    setBusy(true);
    setError('');
    const result = await apiClient<{ campus_change_role: CampusRole }>(apiUrl('/api/users/me/campus-role'), {
      method: 'PATCH',
      body: JSON.stringify({ campus_change_role: next }),
    });
    setBusy(false);
    if (!result.success) {
      setError(result.error || t('error'));
      return;
    }
    setRole(next);
    onSaved?.(next);
  };

  return (
    <div className="space-y-2">
      <Label htmlFor="campus-change-role">{t('label')}</Label>
      <Select
        value={role || undefined}
        disabled={busy}
        onValueChange={(v) => {
          if (CAMPUS_ROLES.includes(v as CampusRole)) void save(v as CampusRole);
        }}
      >
        <SelectTrigger id="campus-change-role" className="h-11">
          <SelectValue placeholder={t('placeholder')} />
        </SelectTrigger>
        <SelectContent>
          {CAMPUS_ROLES.map((r) => (
            <SelectItem key={r} value={r}>
              {campusRoleLabel(r, t)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
