import { apiGet, apiPost } from '@/app/lib/csrf';
import type {
  AcceptEvaluacionInput,
  CompromisoDto,
  CreateCompromisoInput,
  CreateEquipoInput,
  CreateRetoInput,
  CreateSolucionInput,
  DashboardDto,
  EquipoDto,
  EvaluacionDto,
  RetoDto,
  RetosStatusDto,
  SolucionDto,
} from './types';

export const RETOS_API_BASE = '/api/retos-comunitarios';

export class RetosApiError extends Error {
  constructor(
    public readonly status: number,
    message?: string,
  ) {
    super(message ?? `HTTP ${status}`);
    this.name = 'RetosApiError';
  }
}

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message: string | undefined;
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      message = body.error ?? body.message;
    } catch {
      message = undefined;
    }
    throw new RetosApiError(res.status, message);
  }
  return (await res.json()) as T;
}

const get = async <T>(path: string): Promise<T> => parse<T>(await apiGet(`${RETOS_API_BASE}${path}`));

const post = async <T>(path: string, body: unknown = {}): Promise<T> =>
  parse<T>(await apiPost(`${RETOS_API_BASE}${path}`, body));

export const getRetosStatus = () => get<RetosStatusDto>('/status');

export const listRetos = () => get<RetoDto[]>('/retos');
export const createReto = (input: CreateRetoInput) => post<RetoDto>('/retos', input);
export const getReto = (id: string) => get<RetoDto>(`/retos/${encodeURIComponent(id)}`);
export const transitionReto = (id: string, estado: string) =>
  post<RetoDto>(`/retos/${encodeURIComponent(id)}/transition`, { estado });

export const listEquipos = (retoId: string) =>
  get<EquipoDto[]>(`/retos/${encodeURIComponent(retoId)}/equipos`);
export const createEquipo = (retoId: string, input: CreateEquipoInput) =>
  post<EquipoDto>(`/retos/${encodeURIComponent(retoId)}/equipos`, input);

export const listSoluciones = (retoId: string) =>
  get<SolucionDto[]>(`/soluciones?reto_id=${encodeURIComponent(retoId)}`);
export const createSolucion = (input: CreateSolucionInput) => post<SolucionDto>('/soluciones', input);
export const linkSurvey = (solucionId: string) =>
  post<SolucionDto>(`/soluciones/${encodeURIComponent(solucionId)}/link-survey`);
export const evaluateSolucion = (solucionId: string) =>
  post<EvaluacionDto>(`/soluciones/${encodeURIComponent(solucionId)}/evaluate`);

export const listEvaluaciones = (solucionId: string) =>
  get<EvaluacionDto[]>(`/evaluaciones?solucion_id=${encodeURIComponent(solucionId)}`);
export const acceptEvaluacion = (evaluacionId: string, input: AcceptEvaluacionInput = {}) =>
  post<EvaluacionDto>(`/evaluaciones/${encodeURIComponent(evaluacionId)}/accept`, input);

export const listCompromisos = (solucionId: string) =>
  get<CompromisoDto[]>(`/compromisos?solucion_id=${encodeURIComponent(solucionId)}`);
export const createCompromiso = (input: CreateCompromisoInput) =>
  post<CompromisoDto>('/compromisos', input);

export const getRetosDashboard = () => get<DashboardDto>('/dashboard');
