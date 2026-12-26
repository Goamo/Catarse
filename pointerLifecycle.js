// pointerLifecycle.js — pure helpers for pointer-operation termination.
export function pointerTermination(eventType) {
  if (eventType === 'pointerup') return 'commit';
  if (eventType === 'pointercancel' || eventType === 'lostpointercapture') return 'cancel';
  return 'ignore';
}

export function isMatchingPointer(activePointerId, eventPointerId) {
  return activePointerId !== null && activePointerId !== undefined &&
    activePointerId === eventPointerId;
}
