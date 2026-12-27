// Give the result time to be seen, then require both players to stop pressing.
export function createResultGate(now) {
  return { unlockAt: now + 1.5, neutralSince: null, ready: false };
}
export function updateResultGate(gate, frames, now, escapeHeld = false) {
  if (gate.ready) return true;
  const active = escapeHeld || frames.some(f => f.menuHeld || f.held.some(Boolean) ||
    f.pressed.some(Boolean) || f.released.some(Boolean) || f.start || f.back || f.menuX || f.menuY);
  if (active) gate.neutralSince = null;
  else if (gate.neutralSince === null) gate.neutralSince = now;
  if (now >= gate.unlockAt && gate.neutralSince !== null && now - gate.neutralSince >= .35) gate.ready = true;
  return gate.ready;
}
