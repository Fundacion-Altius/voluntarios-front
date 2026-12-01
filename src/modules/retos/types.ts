export type RetoEstado = 'propuesto' | 'en_progreso' | 'resuelto' | 'archivado';

export interface RetosStatusDto {
  enabled: boolean;
  flag?: string;
}

export interface RetoDto {
  id: string;
  tenant_id: string;
  titulo: string;
  descripcion: string;
  origen_comunitario: boolean;
  estado: string;
  fecha_creacion: string;
  /** Linked Klaruk project (day-one). */
  project_id?: string | null;
}

export interface EquipoDto {
  id: string;
  tenant_id: string;
  reto_id: string;
  nombre: string;
  descripcion: string | null;
}

export interface SolucionDto {
  id: string;
  tenant_id: string;
  reto_id: string;
  equipo_id: string;
  problema_abordado: string;
  descripcion: string;
  como_se_implementa: string;
  composicion_equipo: string;
  plan_proximo_paso: string;
  responsable: string;
  estado: string;
  survey_id: string | null;
  fecha_creacion: string;
}

export interface CriterioScoreDto {
  criterio: string;
  score: number | null;
  justificacion: string;
  pending?: boolean;
}

export interface EvaluacionDto {
  id: string;
  solucion_id?: string;
  scores: CriterioScoreDto[];
  total: number | null;
  status: string;
  voz_pueblo_pending: boolean;
  force_closed: boolean;
  force_close_reason: string | null;
  response_count: number;
  rubric_version: string;
}

export interface CompromisoDto {
  id: string;
  solucion_id: string;
  responsable_entidad: string;
  contacto: string;
  fecha_compromiso: string;
  estado: string;
}

export interface DashboardDto {
  ranking: Array<{ solucion_id: string; total: number; titulo?: string }>;
  completion_rate: {
    soluciones_entregadas: number;
    soluciones_total: number;
    compromisos_cumplidos: number;
    compromisos_total: number;
  };
  criterio_means: Record<string, number | null>;
  surveys_pending: Array<{ solucion_id: string; response_count: number }>;
}

export interface CreateRetoInput {
  titulo: string;
  descripcion: string;
  origen_comunitario?: boolean;
}

export interface CreateEquipoInput {
  nombre: string;
  descripcion?: string;
}

export interface CreateSolucionInput {
  reto_id: string;
  equipo_id: string;
  problema_abordado: string;
  descripcion: string;
  como_se_implementa: string;
  composicion_equipo: string;
  plan_proximo_paso: string;
  responsable: string;
}

export interface CreateCompromisoInput {
  solucion_id: string;
  responsable_entidad: string;
  contacto: string;
  fecha_compromiso: string;
}

export interface AcceptEvaluacionInput {
  force?: boolean;
  reason?: string;
}
