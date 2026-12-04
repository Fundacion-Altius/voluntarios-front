'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AdminStepper, type AdminStep } from '@/modules/comandero/components/admin/AdminStepper';
import { LiveSession } from '@/modules/comandero/components/admin/LiveSession';
import { MenuCard } from '@/modules/comandero/components/admin/MenuCard';
import { NextStepCard } from '@/modules/comandero/components/admin/NextStepCard';
import { StartSessionForm } from '@/modules/comandero/components/admin/StartSessionForm';
import { SummaryCard } from '@/modules/comandero/components/admin/SummaryCard';
import { comanderoApi } from '@/modules/comandero/api';
import type { OpenSession, OrderLine, SessionSummary } from '@/modules/comandero/types';
import { useComanderoFloor } from '@/modules/comandero/useComandero';

export default function ComanderoAdminPage() {
  const t = useTranslations('comandero.admin');
  const tSession = useTranslations('comandero.admin.session');
  const [step, setStep] = useState<AdminStep>('carta');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionLabel, setSessionLabel] = useState<string | null>(null);
  const [openSessions, setOpenSessions] = useState<OpenSession[]>([]);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const { floor, refresh } = useComanderoFloor(sessionId);

  const refreshOpen = async () => {
    const res = await comanderoApi.listOpenSessions();
    if (res.success) setOpenSessions(res.data);
    else setOpenSessions([]);
  };

  // Re-enter an in-progress service after leaving / logging back in.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await comanderoApi.listOpenSessions();
      if (cancelled || !res.success) return;
      setOpenSessions(res.data);
      if (res.data.length === 1) {
        setSessionId(res.data[0].id);
        setSessionLabel(res.data[0].label);
        setStep('sala');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (summary) setStep('cierre');
    else if (sessionId) setStep('sala');
  }, [sessionId, summary]);

  const start = async (label: string) => {
    setBusy(true);
    const res = await comanderoApi.startSession({ label });
    setBusy(false);
    if (!res.success) return;
    setSessionId(res.data.id);
    setSessionLabel(res.data.label);
    setSummary(null);
    setStep('sala');
    await refreshOpen();
  };

  const resume = (session: OpenSession) => {
    setSessionId(session.id);
    setSessionLabel(session.label);
    setSummary(null);
    setStep('sala');
  };

  const addTable = async (label: string) => {
    if (!sessionId) return;
    await comanderoApi.addTable(sessionId, label);
    await refresh();
  };

  const voidLine = async (line: OrderLine, reason: string) => {
    await comanderoApi.voidLine(line.id, reason);
    await refresh();
  };

  const close = async () => {
    if (!sessionId) return;
    setBusy(true);
    const res = await comanderoApi.closeSession(sessionId, {});
    setBusy(false);
    if (!res.success) return;
    setSummary(res.data);
    setSessionId(null);
    setSessionLabel(null);
    setStep('cierre');
    await refreshOpen();
  };

  const resumable = openSessions.filter((s) => s.id !== sessionId);

  const resumeList = resumable.length > 0 && !sessionId && (
    <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3" data-testid="comandero-session-resume-list">
      <p className="text-sm font-medium">{tSession('resumeTitle')}</p>
      <ul className="space-y-2">
        {resumable.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm">{s.label}</span>
            <Button size="sm" variant="secondary" data-testid="comandero-session-resume" onClick={() => resume(s)}>
              {tSession('resume')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1" data-testid="comandero-admin">
        <h1 className="font-heading text-2xl font-semibold text-foreground">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>

      <AdminStepper
        step={step}
        onStep={setStep}
        canOpenSala={Boolean(sessionId)}
        canOpenCierre={Boolean(summary)}
      />

      {step === 'carta' && (
        <div className="grid gap-4 lg:grid-cols-2" data-testid="comandero-carta-grid">
          <MenuCard />
          <div className="space-y-3">
            {resumeList}
            <NextStepCard
              busy={busy}
              sessionOpen={Boolean(sessionId)}
              onStart={start}
              onGoSala={() => setStep('sala')}
            />
          </div>
        </div>
      )}

      {step === 'abrir' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('nextStep.title')}</CardTitle>
            <p className="text-sm text-muted-foreground">{t('nextStep.body')}</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {sessionId ? (
              <p className="text-sm text-muted-foreground" data-testid="comandero-session-current">
                {tSession('current', { label: sessionLabel ?? '' })}
              </p>
            ) : (
              <>
                {resumeList}
                <StartSessionForm busy={busy} onStart={start} />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {step === 'sala' && sessionId && (
        <div className="space-y-2">
          {sessionLabel && (
            <p className="text-sm text-muted-foreground" data-testid="comandero-session-current">
              {tSession('current', { label: sessionLabel })}
            </p>
          )}
          <LiveSession floor={floor} busy={busy} onAddTable={addTable} onClose={close} onVoidLine={voidLine} />
        </div>
      )}

      {step === 'cierre' && (
        <div className="space-y-4">
          {summary && <SummaryCard summary={summary} />}
          <Card>
            <CardHeader>
              <CardTitle>{t('session.newAfterClose')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {resumeList}
              <StartSessionForm busy={busy} onStart={start} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
