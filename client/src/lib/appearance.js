// Appearance preferences (motion, density). The server stores them per user; a local copy lets
// them apply instantly on load (before sign-in) and on this device. They only affect presentation.
const KEY = 'rag2o.appearance.v1';
const DEFAULTS = { motion: 'system', density: 'comfortable' };
const listeners = new Set();

function read() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}
let current = read();

const systemReduced = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** True when animation should be minimised: the user chose "reduce", or chose "system" and the OS asks for it. */
export function prefersReducedMotion() {
  if (current.motion === 'reduce') return true;
  if (current.motion === 'full') return false;
  return systemReduced();
}

export function getAppearance() {
  return current;
}

export function applyAppearance(prefs = {}) {
  current = { ...current, ...(prefs.motion ? { motion: prefs.motion } : {}), ...(prefs.density ? { density: prefs.density } : {}) };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {}
  const root = document.documentElement;
  root.dataset.motion = prefersReducedMotion() ? 'reduce' : 'full';
  root.dataset.density = current.density;
  listeners.forEach((fn) => fn(current));
}

/** Subscribe to changes (preference edits or OS setting changes). Returns an unsubscribe function. */
export function onAppearanceChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => applyAppearance({}));
applyAppearance({});
