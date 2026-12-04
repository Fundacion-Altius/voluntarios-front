/**
 * Comandero (KL-E-022) frontend types. Mirror of the backend module contract.
 * Training simulation only — no real payment. Tenant resolved by the backend from the host.
 */

export type Station = 'cocina' | 'barra';
export type ItemCategory = 'plato' | 'bebida';
/**
 * borrador = waiter draft (not yet sent); confirm → pedido.
 * anulado = voided after send (keeps reason for estación).
 */
export type LineStatus = 'borrador' | 'pedido' | 'en_preparacion' | 'listo' | 'servido' | 'anulado';
export type OrderStatus = 'abierta' | 'servida' | 'cobrada' | 'cerrada';
export type SessionStatus = 'activa' | 'cerrada';

export interface MenuItem {
  id: string;
  tenant_id: string;
  name: string;
  category: ItemCategory;
  price_cents: number;
  allergen_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionMenuItem {
  id: string;
  session_id: string;
  source_item_id: string | null;
  name: string;
  category: ItemCategory;
  station: Station;
  price_cents: number;
  allergen_code: string | null;
}

export interface PracticeSession {
  id: string;
  label: string;
  status: SessionStatus;
  activity_type_id: string | null;
  student_role: string | null;
  cycle_completed: number;
  teacher_note: string | null;
  started_at: string;
  closed_at: string | null;
}

export interface Table {
  id: string;
  session_id: string;
  label: string;
}

export interface Order {
  id: string;
  session_id: string;
  table_id: string;
  status: OrderStatus;
  subtotal_cents: number;
}

export interface OrderLine {
  id: string;
  order_id: string;
  snapshot_item_id: string;
  name: string;
  station: Station;
  price_cents: number;
  status: LineStatus;
  note: string | null;
  void_reason?: string | null;
  ordered_at: string;
  preparing_at: string | null;
  ready_at: string | null;
  served_at: string | null;
}

/** What a student sees of a running service: enough to pick it by name, nothing from the teacher. */
export interface OpenSession {
  id: string;
  label: string;
  status: SessionStatus;
  started_at: string;
}

/** A line waiting at a station, with the table it belongs to (for tickets grouped by table). */
export interface QueueLine extends OrderLine {
  table_id: string;
  table_label: string;
}

export interface FloorTable {
  table: Table;
  open_order: Order | null;
  lines: OrderLine[];
}

export interface FloorState {
  session_id: string;
  tables: FloorTable[];
}

export interface StationReport {
  lines_ready: number;
  lines_served: number;
  avg_prep_ms: number;
}

/** Per-mesa camarero KPIs (aula: one student ≈ one mesa). */
export interface WaiterReport {
  table_id: string;
  table_label: string;
  lines_served: number;
  orders_closed: number;
  /** null = no sample; 0 = instant serve. */
  avg_serve_ms: number | null;
  avg_ticket_ms: number | null;
}

export interface SessionSummary {
  session_id: string;
  avg_phase_ms: { pedido: number; en_preparacion: number; listo: number };
  waiting_lines: number;
  service_order: Array<{ line_id: string; name: string; served_at: string | null }>;
  /** Simulated till — sum of closed-order subtotals (no real payment). */
  recaudacion_cents: number;
  stations: { cocina: StationReport; barra: StationReport };
  camarero: { orders_closed: number; lines_served: number; recaudacion_cents: number };
  /** Per-mesa camarero leaderboard (fastest serve first). */
  waiters?: WaiterReport[];
  fastest_waiter_label?: string | null;
}
