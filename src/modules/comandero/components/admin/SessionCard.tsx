'use client';

import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { comanderoApi } from '@/modules/comandero/api';
import type { OpenSession, SessionSummary } from '@/modules/comandero/types';
import { useComanderoFloor } from '@/modules/comandero/useComandero';
import { LiveSession } from './LiveSession';
import { StartSessionForm } from './StartSessionForm';
import { SummaryCard } from './SummaryCard';

/** The practice session (docente): start a service, resume an open one, close it and read the report. */
export function SessionCard() {
  const t = useTranslations('comandero.admin.session');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionLabel, setSessionLabel] = useState<string | null>(null);
  const [openSessions, setOpenSessions] = useState<OpenSession[]>([]);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [bootstrapped, setBootstrapped] = useState(false);
  const { floor, refresh } = useComanderoFloor(sessionId);

  const refreshOpen = async () => {
    const res = await comanderoApi.listOpenSessions();
    if (res.success) setOpenSessions(res.data);
    else setOpenSessions([]);
  };

  // On mount (and after login / remount), pick up any in-progress service so the
  // docente can re-enter without starting a new one.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await comanderoApi.listOpenSessions();
      if (cancelled) return;
      if (res.success) {
        setOpenSessions(res.data);
        if (res.data.length === 1) {
          setSessionId(res.data[0].id);
          setSessionLabel(res.data[0].label);
        }
      }
      setBootstrapped(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const start = async (label: string) => {
    setBusy(true);
    const res = await comanderoApi.startSession({ label });
    setBusy(false);
    if (!res.success) return;
    setSessionId(res.data.id);
    setSessionLabel(res.data.label);
    setSummary(null);
    await refreshOpen();
  };

  const resume = (session: OpenSession) => {
    setSessionId(session.id);
    setSessionLabel(session.label);
    setSummary(null);
  };

  const addTable = async (label: string) => {
    if (!sessionId) return;
    await comanderoApi.addTable(sessionId, label);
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
    await refreshOpen();
  };

  const resumable = openSessions.filter((s) => s.id !== sessionId);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{t('title')}</CardTitle>
        {sessionId && (
          <Button
            variant="outline"
            size="icon"
            aria-label={t('refresh')}
            data-testid="comandero-floor-refresh"
            onClick={() => refresh()}
          >
            <RefreshCw className="size-4" />
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {sessionId ? (
          <div className="space-y-2">
            {sessionLabel && (
              <p className="text-sm text-muted-foreground" data-testid="comandero-session-current">
                {t('current', { label: sessionLabel })}
              </p>
            )}
            <LiveSession floor={floor} busy={busy} onAddTable={addTable} onClose={close} />
          </div>
        ) : (
          <div className="space-y-4">
            {bootstrapped && resumable.length > 0 && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3" data-testid="comandero-session-resume-list">
                <p className="text-sm font-medium">{t('resumeTitle')}</p>
                <ul className="space-y-2">
                  {resumable.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm">{s.label}</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        data-testid="comandero-session-resume"
                        onClick={() => resume(s)}
                      >
                        {t('resume')}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <StartSessionForm busy={busy} onStart={start} />
          </div>
        )}
        {summary && <SummaryCard summary={summary} />}
      </CardContent>
    </Card>
  );
}
