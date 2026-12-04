/**
 * Фасад API для UI. Сейчас все методы — stubs.
 * При подключении бэкенда замените реализации в lib/api/stubs/* или
 * переключите экспорт здесь на HTTP-клиент. См. STUBS.md.
 */
"use client";

export {
  activateInvite,
  canEditThresholds,
  canInvestigate,
  canManageUsers,
  createInvite,
  findInvite,
  getUser,
  getUsers,
  updateUser,
} from "./stubs/users";

export {
  cancelLoginChallenge,
  cancelTwoFactorSetup,
  changePassword,
  clearSession,
  completeLogin,
  confirmTwoFactor,
  disableTwoFactor,
  getLoginChallenge,
  getSession,
  getTwoFactorState,
  login,
  logout,
  startTwoFactorSetup,
} from "./stubs/auth";
export type { ChangePasswordResult, CodeResult, LoginResult, TwoFactorState } from "./stubs/auth";

export {
  getEdge,
  getMapGraph,
  getSlowEdges,
  getViolations,
  hasCustomNodeLayout,
  hasCustomNodePositions,
  hasSavedPositionsFor,
  loadMapCamera,
  resetNodeLayout,
  resetNodePositions,
  saveGraphPositions,
  saveMapCamera,
  updateNodeLayout,
} from "./stubs/map";
export type { SavedCamera } from "./stubs/map";

export { getEdgeDetail, getSpansForEdge, getTrace } from "./stubs/traces";
export {
  exportTraces,
  importTraces,
  resetImportedTraces,
  traceArchiveInfo,
} from "./stubs/trace-archive";
export type { TraceArchiveInfo } from "./stubs/trace-archive";

export { getCompare } from "./stubs/compare";
export type { CompareQuery } from "./stubs/compare";

export { searchTraces } from "./stubs/search";

export {
  getLatencyHistogram,
  getServiceOperations,
  getServiceRed,
} from "./stubs/operations";

export {
  getThresholds,
  resetThresholds,
  saveThresholds,
} from "./stubs/thresholds";

export {
  getStandSettings,
  recalcOptions,
  resetStandSettings,
  saveStandSettings,
} from "./stubs/stand";

export {
  getNotificationPrefs,
  saveNotificationPrefs,
} from "./stubs/preferences";
export type { NotificationPrefs } from "./stubs/preferences";

export {
  addInvestigationNote,
  addInvestigationPin,
  createInvestigation,
  getInvestigation,
  getInvestigations,
  removeInvestigationPin,
  setInvestigationStatus,
  updateInvestigation,
  updateInvestigationNote,
} from "./stubs/investigations";
