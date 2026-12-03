/**
 * Browser-local persistence. The server has no write path.
 *
 * Only the target draft, the selected payload, favourites and recent payloads
 * are stored. Nothing is uploaded. If localStorage is unavailable, an
 * in-memory fallback keeps the current tab usable.
 */

const STATE_KEY = 'reverse-shell-workbench.state.v1';
const SSH_KEY = 'reverse-shell-workbench.ssh.v1';
const SETTINGS_KEY = 'reverse-shell-workbench.settings.v1';
const STATE_LIMIT_BYTES = 64 * 1024;

let memory = new Map();
const persistent = detectStorage();

function detectStorage() {
  try {
    const probe = '__reverse_shell_workbench_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

function readRaw(key) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function writeRaw(key, value, limit = STATE_LIMIT_BYTES) {
  if (byteLength(value) > limit) {
    return { ok: false, error: new Error('The value exceeds the local storage limit.') };
  }
  try {
    localStorage.setItem(key, value);
    memory.delete(key);
    return { ok: true };
  } catch (error) {
    memory.set(key, value);
    return {
      ok: true,
      memoryOnly: true,
      warning: 'Browser storage is unavailable. Changes are kept for this tab only.',
      error,
    };
  }
}

function removeRaw(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* Storage can be blocked. */
  }
  memory.delete(key);
}

function parseJson(value, fallback = null) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function byteLength(value) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(value ?? '')).length;
  return new Blob([String(value ?? '')]).size;
}

export function isPersistent() {
  return persistent;
}

export function loadState() {
  return parseJson(readRaw(STATE_KEY), null);
}

export function saveState(state) {
  try {
    return writeRaw(STATE_KEY, JSON.stringify(state));
  } catch (error) {
    return { ok: false, error };
  }
}

export function clearState() {
  removeRaw(STATE_KEY);
}

export function loadSshState() {
  return parseJson(readRaw(SSH_KEY), null);
}

export function saveSshState(state) {
  try {
    return writeRaw(SSH_KEY, JSON.stringify(state));
  } catch (error) {
    return { ok: false, error };
  }
}

export function clearSshState() {
  removeRaw(SSH_KEY);
}

export function getSettings() {
  const settings = parseJson(readRaw(SETTINGS_KEY), {});
  return settings && typeof settings === 'object' ? settings : {};
}

export function saveSettings(patch) {
  const current = getSettings();
  return writeRaw(SETTINGS_KEY, JSON.stringify({ ...current, ...patch }), 16 * 1024);
}

export const STORAGE_KEYS = Object.freeze({ STATE_KEY, SSH_KEY, SETTINGS_KEY });
