export type Role = "viewer" | "analyst" | "admin";

export type UserStatus = "active" | "invited" | "disabled";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type HealthState = "ok" | "warn" | "bad";

/** Предустановленные иконки узлов карты */
export type ServiceIconId =
  | "gateway"
  | "orders"
  | "payment"
  | "inventory"
  | "server"
  | "database"
  | "api"
  | "cache"
  | "queue"
  | "default";

export interface ServiceNode {
  id: string;
  /** Техническое имя сервиса (из телеметрии) */
  name: string;
  /** Отображаемое название (кастомное) */
  label?: string;
  icon?: ServiceIconId;
  x: number;
  y: number;
  state: HealthState;
  requestRate: number;
}

export type NodeLayoutPatch = {
  x?: number;
  y?: number;
  label?: string;
  icon?: ServiceIconId;
};

export interface ServiceEdge {
  id: string;
  source: string;
  target: string;
  calls: number;
  latencyP95Ms: number;
  errorRate: number;
  state: HealthState;
}

export interface SpanItem {
  id: string;
  edgeId: string;
  traceId: string;
  service: string;
  operation: string;
  durationMs: number;
  error: boolean;
  timestamp: string;
}

export interface TraceSpan {
  id: string;
  service: string;
  operation: string;
  startMs: number;
  durationMs: number;
  error: boolean;
  parentId?: string | null;
  /** На критическом пути задержки (Jaeger-like) */
  onCriticalPath?: boolean;
}

export interface Trace {
  id: string;
  rootService: string;
  durationMs: number;
  error: boolean;
  spans: TraceSpan[];
  criticalPathSpanIds?: string[];
}

export interface TraceSearchHit {
  traceId: string;
  startTimeUnixNano: number;
  durationMs: number;
  spanCount: number;
  errorCount: number;
  rootService: string | null;
  rootOperation: string | null;
}

export interface TraceSearchQuery {
  service?: string;
  operation?: string;
  minDurationMs?: number;
  maxDurationMs?: number;
  /** Длительность отдельного вызова, а не всей трассы. */
  spanMinMs?: number;
  spanMaxMs?: number;
  errorsOnly?: boolean;
  limit?: number;
}

export interface OperationStats {
  operation: string;
  calls: number;
  errorRate: number;
  latencyP95Ms: number;
}

export interface RedPoint {
  t: number;
  calls: number;
  errorRate: number;
  latencyP95Ms: number;
}

export interface HistogramBin {
  fromMs: number;
  toMs: number;
  count: number;
}

export interface Thresholds {
  maxLatencyMs: number;
  maxErrorRate: number;
}

export interface StandSettings {
  retentionDays: number;
  recalcSec: number;
}

export interface Invite {
  token: string;
  email: string;
  role: Exclude<Role, "admin">;
  ttlHours: number;
  used: boolean;
}

export interface CompareRow {
  edgeId: string;
  label: string;
  latencyA: number;
  latencyB: number;
  errorA: number;
  errorB: number;
  callsA: number;
  callsB: number;
}

export interface MapFiltersQuery {
  period: string;
  service: string;
  onlyErrors: boolean;
  customFrom: string;
  customTo: string;
}

export interface MapGraphResult {
  services: ServiceNode[];
  edges: ServiceEdge[];
  emptyReason?: string;
}

export interface EdgeDetailResult {
  edge: ServiceEdge;
  spans: SpanItem[];
}

export interface ThresholdViolation {
  edgeId: string;
  label: string;
  latencyP95Ms: number;
  errorRate: number;
  reasons: string[];
}

export type InvestigationStatus = "open" | "progress" | "resolved" | "closed";

export type InvestigationPinKind = "edge" | "trace" | "violation" | "compare";

export interface InvestigationPin {
  id: string;
  kind: InvestigationPinKind;
  ref: string;
  label: string;
}

export interface InvestigationNote {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
  updatedAt?: string;
}

export interface InvestigationEvent {
  id: string;
  at: string;
  actorId: string;
  actorName: string;
  text: string;
}

export interface Investigation {
  id: string;
  title: string;
  description: string;
  period: string;
  service: string;
  status: InvestigationStatus;
  ownerId: string;
  ownerName: string;
  createdAt: string;
  updatedAt: string;
  pins: InvestigationPin[];
  notes: InvestigationNote[];
  events: InvestigationEvent[];
}
