import type { HealthState, ServiceEdge, ServiceNode, Thresholds } from "./types";

export function stateFromMetrics(
  latencyP95Ms: number,
  errorRate: number,
  thresholds: Thresholds,
): HealthState {
  const latBad = latencyP95Ms >= thresholds.maxLatencyMs;
  const errBad = errorRate >= thresholds.maxErrorRate;
  if (latBad || errBad) return "bad";
  const latWarn = latencyP95Ms >= thresholds.maxLatencyMs * 0.65;
  const errWarn = errorRate >= thresholds.maxErrorRate * 0.5;
  if (latWarn || errWarn) return "warn";
  return "ok";
}

export function withEdgeState(
  edge: Omit<ServiceEdge, "state">,
  thresholds: Thresholds,
): ServiceEdge {
  return {
    ...edge,
    state: stateFromMetrics(edge.latencyP95Ms, edge.errorRate, thresholds),
  };
}

export function deriveNodeStates(
  services: ServiceNode[],
  edges: ServiceEdge[],
): ServiceNode[] {
  return services.map((s) => {
    const related = edges.filter((e) => e.source === s.id || e.target === s.id);
    if (related.some((e) => e.state === "bad")) {
      return { ...s, state: "bad" as const };
    }
    if (related.some((e) => e.state === "warn")) {
      return { ...s, state: "warn" as const };
    }
    return { ...s, state: "ok" as const };
  });
}
