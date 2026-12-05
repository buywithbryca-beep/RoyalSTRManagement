import type { ManagerAdapter, ManagerResult } from "./model";

export const OPS_MANAGER_UNAVAILABLE = "Live OPS manager operations are unsupported: the actual OPS source, PROJECT_STANDARDS, schema, authorization policies, key and test sessions are inaccessible. No live endpoint, provider, migration or cross-device integration has been invented. Use the explicitly labelled device-only practice manager.";

/** Fail closed. This is not a sync engine and makes no network or storage calls. */
export function createOpsManagerGateway(): ManagerAdapter {
  const unsupported = async <T>(): Promise<ManagerResult<T>> => ({ ok: false, code: "unsupported", error: OPS_MANAGER_UNAVAILABLE });
  return {
    getSnapshot: () => unsupported(),
    assign: () => unsupported(),
    createManual: () => unsupported(),
    reschedule: () => unsupported(),
    cancel: () => unsupported(),
    review: () => unsupported(),
    retryReview: () => unsupported(),
    hasPendingReview: () => false,
    getMedia: () => unsupported(),
  };
}
