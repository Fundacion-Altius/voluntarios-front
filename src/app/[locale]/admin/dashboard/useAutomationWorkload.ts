'use client';

import { useEffect, useState } from 'react';
import { getApiBaseUrl } from '@/lib/apiUrl';
import { useSession } from 'next-auth/react';
import {
  normalizeAutomationBreakdown,
  type AutomationMetricsView,
  type ManualTaskView,
} from './components/AutomationWorkloadWidget';

const API_URL = getApiBaseUrl();

function normalizeMetricsBody(body: unknown): AutomationMetricsView | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;
  if (raw.error || Object.keys(raw).length === 0) return null;
  const tasksAutomated = Number(raw.tasksAutomated ?? raw.tasks_automated);
  const hoursSaved = Number(raw.hoursSaved ?? raw.hours_saved);
  return {
    tasksAutomated: Number.isFinite(tasksAutomated) ? tasksAutomated : 0,
    hoursSaved: Number.isFinite(hoursSaved) ? hoursSaved : 0,
    breakdown: normalizeAutomationBreakdown(
      (raw.breakdown as AutomationMetricsView['breakdown']) ?? null,
    ),
  };
}

export function useAutomationWorkload() {
  const { data: session } = useSession();
  const [metrics, setMetrics] = useState<AutomationMetricsView | null>(null);
  const [manualTasks, setManualTasks] = useState<ManualTaskView[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = (session as { authToken?: string } | null)?.authToken;
    const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
    setIsLoading(true);

    Promise.all([
      fetch(`${API_URL}/api/automation/metrics`, { headers, credentials: 'include' }).then((res) => res.json()),
      fetch(`${API_URL}/api/automation/manual-tasks`, { headers, credentials: 'include' }).then((res) => res.json()),
    ])
      .then(([metricsBody, manualBody]) => {
        setMetrics(normalizeMetricsBody(metricsBody));
        setManualTasks(manualBody?.tasks ?? []);
      })
      .catch(() => {
        setMetrics(null);
        setManualTasks([]);
      })
      .finally(() => setIsLoading(false));
  }, [session]);

  return { metrics, manualTasks, isLoading };
}
