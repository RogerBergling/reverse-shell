/**
 * Pure generator logic. Kept free of DOM APIs so the same functions can be
 * unit-tested with `node --test` and reused by the page.
 *
 * Security note: generated text is never executed here. The page copies it to
 * the clipboard or downloads it. Template values are validated, and shell
 * generation is only a text substitution; the operator still reviews and runs
 * the command in their own environment.
 */

import {
  FAMILIES,
  LISTENER_BY_ID,
  LISTENERS,
  OS_OPTIONS,
  PAYLOAD_BY_ID,
  PAYLOADS,
  SHELLS,
} from './data/payloads.js';

export const ENCODINGS = [
  { id: 'none', label: 'None (raw)', hint: 'Copy the command exactly as generated.' },
  { id: 'url', label: 'URL encode', hint: 'Percent-encode the whole command for a URL or form value.' },
  { id: 'url2', label: 'Double URL encode', hint: 'Encode twice when an intermediary decodes once.' },
  { id: 'base64', label: 'Base64', hint: 'UTF-8 base64 for transport. This is not encryption.' },
  { id: 'base64url', label: 'Base64 URL-safe', hint: 'Base64 with - and _ instead of + and /, padding removed.' },
];

export const DEFAULT_TARGET = Object.freeze({
  host: '10.10.14.5',
  port: '4444',
  shell: 'bash',
});

const DEFAULT_SELECTION = Object.freeze({
  reverse: 'bash-i',
  bind: 'bind-nc-e',
  msfvenom: 'msf-linux-x64',
  listeners: 'nc',
  upgrade: 'upgrade-python-pty',
});

const FAMILY_IDS = new Set(FAMILIES.map((family) => family.id));
const ENCODING_IDS = new Set(ENCODINGS.map((encoding) => encoding.id));
const OS_IDS = new Set(OS_OPTIONS.map((option) => option.id));
const SHELL_VALUES = new Set(SHELLS.map((shell) => shell.value));

const HOST_LABEL = /^[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?$/;

export function defaultState() {
  return {
    ...DEFAULT_TARGET,
    encoding: 'none',
    family: 'reverse',
    os: 'all',
    query: '',
    selected: { ...DEFAULT_SELECTION },
    favorites: [],
    recent: [],
  };
}

function asText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function validSelection(family) {
  if (family === 'listeners') return LISTENER_BY_ID[DEFAULT_SELECTION.listeners] ? DEFAULT_SELECTION.listeners : LISTENERS[0].id;
  return PAYLOAD_BY_ID[DEFAULT_SELECTION[family]] ? DEFAULT_SELECTION[family] : PAYLOADS.find((item) => item.family === family)?.id;
}

/** Keep state safe and deterministic when loading localStorage or a hash URL. */
export function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const family = FAMILY_IDS.has(raw.family) ? raw.family : base.family;
  const selected = {};
  for (const item of FAMILIES) {
    const candidate = raw.selected && typeof raw.selected === 'object' ? raw.selected[item.id] : null;
    if (item.id === 'listeners') {
      selected[item.id] = LISTENER_BY_ID[candidate] ? candidate : validSelection(item.id);
    } else {
      selected[item.id] = PAYLOAD_BY_ID[candidate] && PAYLOAD_BY_ID[candidate].family === item.id
        ? candidate
        : validSelection(item.id);
    }
  }
  const favorites = Array.isArray(raw.favorites)
    ? [...new Set(raw.favorites.filter((id) => typeof id === 'string' && PAYLOAD_BY_ID[id]))].slice(0, 100)
    : [];
  const recent = Array.isArray(raw.recent)
    ? [...new Set(raw.recent.filter((id) => typeof id === 'string' && PAYLOAD_BY_ID[id]))].slice(0, 8)
    : [];
  return {
    ...base,
    host: asText(raw.host, base.host).slice(0, 253),
    port: asText(raw.port, base.port).slice(0, 8),
    shell: SHELL_VALUES.has(raw.shell) ? raw.shell : base.shell,
    encoding: ENCODING_IDS.has(raw.encoding) ? raw.encoding : base.encoding,
    family,
    os: OS_IDS.has(raw.os) ? raw.os : base.os,
    query: asText(raw.query, '').slice(0, 80),
    selected,
    favorites,
    recent,
  };
}

function ipv4Check(host, label) {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) {
    return { errors: [`${label} looks like an IPv4 address but is not valid. Use four octets between 0 and 255.`], warnings: [] };
  }
  const octets = parts.map(Number);
  if (octets.every((octet) => octet === 0)) {
    return { errors: [`${label} cannot be 0.0.0.0. That address tells the target to connect to itself.`], warnings: [] };
  }
  if (octets.every((octet) => octet === 255)) {
    return { errors: [`${label} cannot be 255.255.255.255.`], warnings: [] };
  }
  if (octets[0] === 127) {
    return { errors: [], warnings: [`${label} is a loopback address. It only works when the target is on the same machine.`] };
  }
  if (octets[0] === 169 && octets[1] === 254) {
    return { errors: [], warnings: [`${label} is a link-local address. Confirm the target can route to it.`] };
  }
  return { errors: [], warnings: [] };
}

function ipv6Check(host, label) {
  const bare = host.replace(/^\[|\]$/g, '');
  if (!/^[0-9A-Fa-f:.%]+$/.test(bare) || !bare.includes(':')) {
    return { errors: [`${label} is not a valid IPv6 address.`], warnings: [] };
  }
  const warnings = [];
  if (bare === '::' || bare === '0:0:0:0:0:0:0:0') {
    return { errors: [`${label} cannot be the unspecified IPv6 address.`], warnings: [] };
  }
  if (bare === '::1') warnings.push(`${label} is the IPv6 loopback. It only works locally.`);
  return { errors: [], warnings };
}

/**
 * Check an LHOST-style value without assuming it is an IP. Hostnames are
 * allowed because targets often resolve an internal DNS name.
 */
export function checkHost(value, label = 'LHOST') {
  const host = asText(value).trim();
  const out = { errors: [], warnings: [] };
  if (!host) {
    out.errors.push(`${label} is required. This is the address the target must be able to reach.`);
    return out;
  }
  if (host.length > 253) out.errors.push(`${label} is longer than a DNS name can be (253 characters).`);
  if (/\s/.test(host)) out.errors.push(`${label} cannot contain spaces or line breaks.`);
  if (/[\u0000-\u001f\u007f]/.test(host)) out.errors.push(`${label} contains control characters.`);
  if (host.startsWith('-')) out.errors.push(`${label} cannot start with a dash; it could be parsed as a command option.`);
  if (out.errors.length > 0) return out;

  const stripped = host.replace(/^\[|\]$/g, '');
  if (/^[0-9.]+$/.test(stripped)) {
    const result = ipv4Check(stripped, label);
    out.errors.push(...result.errors);
    out.warnings.push(...result.warnings);
    return out;
  }
  if (stripped.includes(':')) {
    const result = ipv6Check(stripped, label);
    out.errors.push(...result.errors);
    out.warnings.push(...result.warnings);
    return out;
  }
  if (!/^[A-Za-z0-9._-]+$/.test(stripped)) {
    out.errors.push(`${label} must be an IP address or a hostname (letters, digits, dots, underscores and hyphens).`);
    return out;
  }
  const labels = stripped.split('.');
  for (const item of labels) {
    if (!HOST_LABEL.test(item)) {
      out.errors.push(`${label} has an invalid DNS label: “${item}”.`);
      break;
    }
  }
  const lower = stripped.toLowerCase();
  if (lower === 'localhost') {
    out.warnings.push(`${label} is localhost. Use the address the target can reach, such as a VPN or tunnel address.`);
  }
  if (lower.endsWith('.local')) {
    out.warnings.push(`${label} looks like a multicast-DNS name. Confirm the target can resolve it.`);
  }
  return out;
}

/** Validate a TCP port supplied as a string while editing. */
export function checkPort(value, label = 'LPORT') {
  const port = asText(value).trim();
  const out = { errors: [], warnings: [] };
  if (!port) {
    out.errors.push(`${label} is required.`);
    return out;
  }
  if (!/^\d+$/.test(port)) {
    out.errors.push(`${label} must contain digits only (1–65535).`);
    return out;
  }
  const number = Number(port);
  if (!Number.isSafeInteger(number) || number < 1 || number > 65535) {
    out.errors.push(`${label} must be between 1 and 65535.`);
    return out;
  }
  if (number < 1024) {
    out.warnings.push(`${label} is below 1024. Binding that port may require elevated privileges on the listener.`);
  }
  return out;
}

export function checkShell(value) {
  const out = { errors: [], warnings: [] };
  if (!SHELL_VALUES.has(value)) out.errors.push('Shell is not one of the supported values.');
  return out;
}

export function validateTarget(state) {
  const host = checkHost(state?.host, 'LHOST');
  const port = checkPort(state?.port, 'LPORT');
  const shell = checkShell(state?.shell);
  const errors = [...host.errors, ...port.errors, ...shell.errors];
  const warnings = [...host.warnings, ...port.warnings, ...shell.warnings];
  return { valid: errors.length === 0, errors, warnings };
}

/** Warn when the selected shell token is obviously wrong for the payload OS. */
export function validateSelection(state) {
  const normalized = normalizeState(state);
  const entry = selectedEntry(normalized);
  const warnings = [];
  if (!entry || !payloadUsesShell(entry)) return { warnings };
  const shell = SHELLS.find((item) => item.value === normalized.shell);
  if (!shell) return { warnings };
  const windowsOnly = entry.os.length > 0 && entry.os.every((os) => os === 'windows');
  const unixOnly = entry.os.every((os) => os === 'linux' || os === 'macos' || os === 'any');
  if (windowsOnly && shell.kind !== 'windows') {
    warnings.push(`This payload targets Windows, but the shell token is “${normalized.shell}”. Choose cmd.exe or powershell.exe.`);
  }
  if (unixOnly && shell.kind !== 'unix') {
    warnings.push(`This payload targets Unix, but the shell token is “${normalized.shell}”. Choose sh, bash or another Unix shell.`);
  }
  return { warnings };
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  if (typeof btoa === 'function') return btoa(binary);
  return Buffer.from(bytes).toString('base64');
}

function utf8Bytes(text) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
  return Uint8Array.from(Buffer.from(text, 'utf8'));
}

export function utf16leBase64(text) {
  const value = String(text);
  const bytes = new Uint8Array(value.length * 2);
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    bytes[index * 2] = code & 0xff;
    bytes[index * 2 + 1] = (code >> 8) & 0xff;
  }
  return bytesToBase64(bytes);
}

export function base64Utf8(text) {
  return bytesToBase64(utf8Bytes(String(text)));
}

function urlEncodeOnce(text) {
  return encodeURIComponent(String(text)).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Transport encoding only. It is explicitly not an obfuscation feature. */
export function encodeTransport(text, mode = 'none') {
  const value = String(text ?? '');
  switch (mode) {
    case 'url': return urlEncodeOnce(value);
    case 'url2': return urlEncodeOnce(urlEncodeOnce(value));
    case 'base64': return base64Utf8(value);
    case 'base64url': return base64Utf8(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    default: return value;
  }
}

export function fillTemplate(template, values) {
  return String(template ?? '').replace(/\{(ip|port|shell|payload)\}/g, (match, key) => {
    const value = values?.[key];
    return value === null || value === undefined ? match : String(value);
  });
}

export function payloadUsesShell(payload) {
  return Boolean(payload && payload.usesShell !== false && String(payload.command || '').includes('{shell}'));
}

export function selectedEntry(state) {
  const normalized = normalizeState(state);
  if (normalized.family === 'listeners') {
    const listener = LISTENER_BY_ID[normalized.selected.listeners];
    if (!listener) return null;
    return {
      ...listener,
      family: 'listeners',
      os: ['any'],
      usesShell: false,
      source: 'payloads',
    };
  }
  return PAYLOAD_BY_ID[normalized.selected[normalized.family]] || null;
}

function valuesFor(state) {
  const normalized = normalizeState(state);
  return {
    // Accept a bracketed IPv6 address in the input, but emit the bare address
    // for shell and netcat consumers. The SSH builder handles brackets itself.
    ip: normalized.host.trim().replace(/^\[|\]$/g, ''),
    port: String(normalized.port).trim(),
    shell: normalized.shell,
  };
}

/**
 * Build the primary output for the current selection.
 * @returns {{entry: object|null, command: string, raw: string, listener: string|null, encoded: boolean, isListener: boolean}}
 */
export function generate(state) {
  const normalized = normalizeState(state);
  const entry = selectedEntry(normalized);
  if (!entry) {
    return { entry: null, command: '', raw: '', listener: null, encoded: false, isListener: false };
  }
  const values = valuesFor(normalized);
  const isListener = normalized.family === 'listeners';
  const raw = fillTemplate(entry.command, values);
  const generated = entry.special === 'ps-encoded'
    ? `powershell -nop -w hidden -noni -ep bypass -enc ${utf16leBase64(raw)}`
    : raw;
  let listener = null;
  if (!isListener && entry.listener) {
    const listenerEntry = LISTENER_BY_ID[entry.listener];
    if (listenerEntry) {
      listener = fillTemplate(listenerEntry.command, {
        ...values,
        payload: entry.msfPayload || 'windows/x64/meterpreter/reverse_tcp',
      });
    }
  }
  return {
    entry,
    command: encodeTransport(generated, normalized.encoding),
    raw: generated,
    listener,
    encoded: normalized.encoding !== 'none',
    isListener,
  };
}

export function listenerEntryFor(entry) {
  if (!entry || !entry.listener) return null;
  return LISTENER_BY_ID[entry.listener] || null;
}

export function filterPayloads({ family = 'reverse', os = 'all', query = '', favorites = [] } = {}) {
  let items;
  if (family === 'listeners') {
    items = LISTENERS.map((listener) => ({
      ...listener,
      family: 'listeners',
      os: ['any'],
      usesShell: false,
      source: 'payloads',
    }));
  } else {
    items = PAYLOADS.filter((item) => item.family === family);
  }
  const needle = String(query || '').trim().toLowerCase();
  const favoriteSet = new Set(favorites);
  return items
    .filter((item) => {
      if (family !== 'listeners' && os !== 'all' && !item.os.includes(os) && !item.os.includes('any')) return false;
      if (!needle) return true;
      const haystack = [item.name, item.summary, ...(item.tags || []), ...(item.os || []), item.id].join(' ').toLowerCase();
      return haystack.includes(needle);
    })
    .sort((a, b) => {
      const af = favoriteSet.has(a.id) ? 0 : 1;
      const bf = favoriteSet.has(b.id) ? 0 : 1;
      if (af !== bf) return af - bf;
      return 0;
    });
}

export function familyCounts() {
  const counts = {};
  for (const family of FAMILIES) {
    counts[family.id] = family.id === 'listeners'
      ? LISTENERS.length
      : PAYLOADS.filter((item) => item.family === family.id).length;
  }
  return counts;
}

export function selectPayload(state, id) {
  const normalized = normalizeState(state);
  if (normalized.family === 'listeners') {
    if (!LISTENER_BY_ID[id]) return normalized;
    normalized.selected.listeners = id;
    return normalized;
  }
  const payload = PAYLOAD_BY_ID[id];
  if (!payload || payload.family !== normalized.family) return normalized;
  normalized.selected[normalized.family] = id;
  return normalized;
}

export function toggleFavorite(state, id) {
  const normalized = normalizeState(state);
  if (!PAYLOAD_BY_ID[id]) return normalized;
  const favorites = new Set(normalized.favorites);
  if (favorites.has(id)) favorites.delete(id);
  else {
    favorites.add(id);
    if (favorites.size > 100) favorites.delete(favorites.values().next().value);
  }
  normalized.favorites = [...favorites];
  return normalized;
}

export function rememberPayload(state, id) {
  const normalized = normalizeState(state);
  if (!PAYLOAD_BY_ID[id]) return normalized;
  normalized.recent = [id, ...normalized.recent.filter((entry) => entry !== id)].slice(0, 8);
  return normalized;
}

/** Query string support for shareable links. Only fields needed to rebuild a view. */
export function stateFromQuery(searchParams, fallback = defaultState()) {
  const base = normalizeState(fallback);
  const get = (key) => searchParams?.get?.(key) ?? null;
  const host = get('ip');
  const port = get('port');
  const shell = get('shell');
  const encoding = get('encoding');
  const family = get('family');
  const payloadId = get('payload');
  const os = get('os');
  const next = {
    ...base,
    host: host === null ? base.host : host,
    port: port === null ? base.port : port,
    shell: shell === null ? base.shell : shell,
    encoding: encoding === null ? base.encoding : encoding,
    family: family === null ? base.family : family,
    os: os === null ? base.os : os,
  };
  if (payloadId) {
    const payload = PAYLOAD_BY_ID[payloadId];
    if (payload) {
      next.family = payload.family;
      next.selected = { ...next.selected, [payload.family]: payloadId };
    } else if (LISTENER_BY_ID[payloadId]) {
      next.family = 'listeners';
      next.selected = { ...next.selected, listeners: payloadId };
    }
  }
  return normalizeState(next);
}

export function buildShareHash(state) {
  const normalized = normalizeState(state);
  const params = new URLSearchParams();
  params.set('ip', normalized.host);
  params.set('port', normalized.port);
  params.set('shell', normalized.shell);
  params.set('encoding', normalized.encoding);
  params.set('family', normalized.family);
  if (normalized.family === 'listeners') params.set('payload', normalized.selected.listeners);
  else params.set('payload', normalized.selected[normalized.family]);
  if (normalized.os !== 'all') params.set('os', normalized.os);
  return `#/?${params.toString()}`;
}

export function downloadExtension(entry) {
  if (!entry) return 'txt';
  if (entry.family === 'msfvenom') {
    if (entry.id.includes('war')) return 'war';
    if (entry.id.includes('aspx')) return 'aspx';
    if (entry.id.includes('php')) return 'php';
    if (entry.id.includes('python')) return 'py';
    if (entry.id.includes('bash')) return 'sh';
    if (entry.id.includes('macos')) return 'macho';
    return 'bin';
  }
  if (entry.family === 'bind' || entry.family === 'reverse') return 'txt';
  if (entry.family === 'upgrade') return 'txt';
  return 'txt';
}
