export const DOCUMENT_STATES = [
  "UPLOADED",
  "QUEUED",
  "EXTRACTING",
  "ANALYZING",
  "NEEDS_REVIEW",
  "COMPLETED",
  "FAILED",
] as const;

export type DocumentLifecycleState = (typeof DOCUMENT_STATES)[number];

const ALLOWED_TRANSITIONS: Record<DocumentLifecycleState, readonly DocumentLifecycleState[]> = {
  UPLOADED: ["QUEUED", "EXTRACTING", "FAILED"],
  QUEUED: ["EXTRACTING", "FAILED"],
  EXTRACTING: ["ANALYZING", "NEEDS_REVIEW", "FAILED"],
  ANALYZING: ["NEEDS_REVIEW", "COMPLETED", "FAILED"],
  NEEDS_REVIEW: ["COMPLETED", "QUEUED", "FAILED"],
  COMPLETED: ["NEEDS_REVIEW", "QUEUED"],
  FAILED: ["QUEUED"],
};

export function canTransitionDocumentState(
  fromState: string,
  toState: DocumentLifecycleState
): boolean {
  if (fromState === toState) return true;
  const allowed = ALLOWED_TRANSITIONS[fromState as DocumentLifecycleState];
  return Array.isArray(allowed) && allowed.includes(toState);
}

export function assertValidDocumentTransition(
  fromState: string,
  toState: DocumentLifecycleState
): void {
  if (!canTransitionDocumentState(fromState, toState)) {
    throw new Error(`Invalid document state transition from ${fromState} to ${toState}.`);
  }
}
