/* FileFlow Agent Dashboard — built on the FileFlow Design System v1.0.
   Vanilla JS, no dependencies.
   Screens: Sign in · Overview · Configuration · System logs · Users & access. */
(() => {
'use strict';

/* ======================= ICONS (24px · stroke 2 · outline) ======================= */
const ICONS = {
  dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  sliders: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pausec: '<circle cx="12" cy="12" r="10"/><line x1="10" x2="10" y1="15" y2="9"/><line x1="14" x2="14" y1="15" y2="9"/>',
  playc: '<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  checkc: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  skip: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  xc: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  wrap: '<line x1="3" x2="21" y1="6" y2="6"/><path d="M3 12h15a3 3 0 1 1 0 6h-4"/><polyline points="16 16 14 18 16 20"/><line x1="3" x2="10" y1="18" y2="18"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  shieldc: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  server: '<rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  flow: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  tail: '<path d="M12 17V3"/><path d="m6 11 6 6 6-6"/><path d="M19 21H5"/>',
  list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  // Users & access
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  userplus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
  key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
  wand: '<path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72"/><path d="m14 7 3 3"/><path d="M5 6v4"/><path d="M19 14v4"/><path d="M10 2v2"/><path d="M7 8H3"/><path d="M21 16h-4"/><path d="M11 3H9"/>',
};
const I = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;

/* ======================= HELPERS ======================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const MIN = 6e4, HR = 36e5, DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fTime = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const fDate = t => { const d = new Date(t); return `${MON[d.getMonth()]} ${d.getDate()}`; };
const fDT = t => `${fDate(t)}, ${fTime(t)}`;
const fDay = t => { const d = new Date(t); return `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
const fSize = b => b == null || b === '' ? '—' : b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1073741824).toFixed(2) + ' GB';
const ago = t => { if (t == null) return ''; const s = Math.max(0, Math.round((Date.now() - t) / 1000)); if (s < 60) return s + 's ago'; const m = Math.round(s / 60); if (m < 60) return m + 'm ago'; const hh = Math.round(m / 60); return hh < 24 ? hh + 'h ago' : Math.round(hh / 24) + 'd ago'; };
/** Server timestamps without an offset ("2026-12-09 06:12:00") are UTC. */
const parseUTC = s => { if (!s) return null; const v = String(s).trim().replace(' ', 'T'); const t = new Date(/([zZ]|[+-]\d\d:?\d\d)$/.test(v) ? v : v + 'Z').getTime(); return Number.isNaN(t) ? null : t; };
/** Agent log timestamps are the agent host's wall clock: parse as-is so they display unchanged. */
const parseWall = (d, ms = '0') => { const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/.exec(d || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0), +ms).getTime() : null; };
const cronValid = c => String(c || '').trim().split(/\s+/).length === 5;
const cronText = c => {
  const p = String(c || '').trim().split(/\s+/); if (p.length !== 5) return 'Invalid schedule';
  if (p.every(x => x === '*')) return 'Every minute';
  const m = p[0].match(/^\*\/(\d+)$/); if (m && p.slice(1).every(x => x === '*')) return `Every ${m[1]} minutes`;
  const hm = p[1].match(/^\*\/(\d+)$/); if (/^\d+$/.test(p[0]) && hm && p.slice(2).every(x => x === '*')) return `Every ${hm[1]} hours at :${pad(p[0])}`;
  if (/^\d+$/.test(p[0]) && p[1] === '*' && p.slice(2).every(x => x === '*')) return `Hourly at :${pad(p[0])}`;
  if (/^\d+$/.test(p[0]) && /^\d+$/.test(p[1]) && p.slice(2).every(x => x === '*')) return `Daily at ${pad(p[1])}:${pad(p[0])}`;
  return 'Custom schedule';
};
const tzValid = tz => { try { new Intl.DateTimeFormat('en', { timeZone: String(tz || '').trim() || 'UTC' }); return true; } catch { return false; } };
/* Timezone picker: every region zone labelled with today's GMT offset, sorted by offset,
   then whole-hour fixed offsets. POSIX inverts the Etc sign: Etc/GMT-6 is GMT+6. */
const tzOffset = tz => { try { return (new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value || '').replace(/^GMT$/, 'GMT+0'); } catch { return ''; } };
const tzMinutes = off => { const m = /^GMT([+-])(\d+)(?::(\d+))?$/.exec(off); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)) : 0; };
let TZ_LIST = null;
function tzList() {
  if (TZ_LIST) return TZ_LIST;
  let zones; try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = ['Asia/Dhaka', 'Asia/Kolkata', 'Asia/Singapore', 'Europe/London', 'America/New_York']; }
  const region = zones.filter(z => z !== 'UTC' && !z.startsWith('Etc/')).map(z => { const off = tzOffset(z); return [z, `${off} · ${z}`, tzMinutes(off)]; })
    .sort((a, b) => a[2] - b[2] || a[0].localeCompare(b[0]));
  const fixed = [];
  for (let n = -12; n <= 14; n++) if (n) fixed.push([`Etc/GMT${n > 0 ? '-' : '+'}${Math.abs(n)}`, `GMT${n > 0 ? '+' : '-'}${Math.abs(n)} · fixed offset`]);
  return (TZ_LIST = { region, fixed, all: new Set(['UTC', ...region.map(r => r[0]), ...fixed.map(f => f[0])]) });
}
function tzOptions(value) {
  const { region, fixed, all } = tzList(), cur = String(value ?? '').trim() || 'UTC';
  const o = ([v, t]) => `<option value="${h(v)}"${v === cur ? ' selected' : ''}>${h(t)}</option>`;
  const kept = all.has(cur) ? '' : o([cur, tzValid(cur) ? `${tzOffset(cur)} · ${cur}` : `${cur} · not a timezone`]);
  return kept + o(['UTC', 'GMT+0 · UTC'])
    + `<optgroup label="By region · follows daylight saving">${region.map(o).join('')}</optgroup>`
    + `<optgroup label="Fixed offset · no daylight saving">${fixed.map(o).join('')}</optgroup>`;
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hl = (text, q) => { const e = h(text); if (!q) return e; return e.replace(new RegExp('(' + reEsc(h(q)) + ')', 'gi'), '<mark>$1</mark>'); };
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const set = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
const fid = k => k.replace(/\./g, '-');

/* ======================= API ======================= */
const SESSION_KEY = 'fileflow_session';
const session = {
  get() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; } },
  set(v) { sessionStorage.setItem(SESSION_KEY, JSON.stringify(v)); },
  clear() { sessionStorage.removeItem(SESSION_KEY); },
};
class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
const detailText = d => Array.isArray(d) ? d.map(x => x.msg || JSON.stringify(x)).join('; ') : typeof d === 'string' ? d : d ? JSON.stringify(d) : '';

async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && S.token) headers.Authorization = `Bearer ${S.token}`;
  let res;
  try { res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }); }
  catch { throw new ApiError('Can’t reach the agent API. Check the agent is running, then retry.', 0); }
  let data = null;
  if (res.status !== 204) { const txt = await res.text(); try { data = txt ? JSON.parse(txt) : null; } catch { data = { detail: txt.slice(0, 300) }; } }
  if (res.status === 401 && auth) { sessionLost(); throw new ApiError('Your session ended.', 401); }
  // A bare "Not Found" is FastAPI's unknown-route reply: the page is newer than the running agent process
  if (res.status === 404 && data?.detail === 'Not Found') throw new ApiError('The running agent is an older version that doesn’t have this action. Restart the agent to load the update, then try again.', 404);
  if (!res.ok) throw new ApiError(detailText(data?.detail) || `Request failed (HTTP ${res.status})`, res.status);
  return data;
}

/* ======================= STATE ======================= */
const ROLE = { super_admin: ['b-brand', 'Super admin'], admin: ['b-brand', 'Admin'], viewer: ['b-warning', 'Viewer'] };
const TYPES = ['local', 'sftp', 'ftp', 's3', 'scp', 'hdfs'];
const T = t => String(t || '').toUpperCase();
const EMPTY_TF = { job_id: '', file_name: '', status: '', source_type: '', dest_type: '', date_from: '', date_to: '' };
const LV = ['DEBUG', 'INFO', 'WARNING', 'ERROR'];
const DEFAULT_LEVELS = ['INFO', 'WARNING', 'ERROR'];

function freshState() {
  return {
    token: null, user: null, route: null, loginNote: '',
    agent: { ok: null, version: '', host: '' },
    meta: { jobs: [], loaded: false, error: '' },               // /jobs, shared by selects and the log rail
    ov: { stats: null, statsErr: '', jobStats: null, tx: null, txErr: '', txLoading: false },
    tf: { ...EMPTY_TF }, tfDraft: { ...EMPTY_TF }, page: 1,
    cfg: { loading: false, loaded: false, error: '', saveError: '' },
    jobs: [], saved: [], open: new Set(), dirty: false, errors: {}, showPw: {},
    lg: { loading: false, loaded: false, error: '', entries: [], runs: new Map(), skew: 0 },
    lf: { job: '__all', levels: [...DEFAULT_LEVELS], logger: '', run: '', range: '24h', from: '', to: '', q: '', group: true, wrap: false, live: false, order: 'desc', lines: 5000 },
    runOpen: {}, logLimit: 60,
    us: { loading: false, loaded: false, error: '', list: [], assignable: [] },
    uf: { q: '', role: '', status: '' },
  };
}
let S = freshState();
const isAdmin = () => !!S.user && (S.user.role === 'admin' || S.user.role === 'super_admin');
const isSuper = () => S.user?.role === 'super_admin';
const canEdit = isAdmin;
const srvNow = () => Date.now() + S.lg.skew;

/* ======================= SHARED COMPONENTS ======================= */
const badge = (cls, txt, dot = true, title = '') => `<span class="badge ${cls}${dot ? '' : ' no-dot'}"${title ? ` title="${h(title)}"` : ''}>${h(txt)}</span>`;
const roleBadge = r => badge(...(ROLE[r] || ['b-neutral', r]), false);
const TX_STATUS = { success: ['b-success', 'Sent'], unverified: ['b-warning', 'Sent (unverified)'], uploaded: ['b-warning', 'Sent (unverified)'], failed: ['b-danger', 'Failed'], pending: ['b-info', 'Pending'], skipped: ['b-warning', 'Duplicate'] };
const txBadge = (s, title = '') => badge(...(TX_STATUS[s] || ['b-neutral', s || 'Unknown']), true, title);
const RUN_STATUS = { success: ['b-success', 'Success'], failed: ['b-danger', 'Failed'], warning: ['b-warning', 'Warning'], skipped: ['b-warning', 'Skipped'], nofiles: ['b-neutral', 'No files'], running: ['b-info', 'Running'], system: ['b-info', 'System'] };
const runBadge = s => badge(...(RUN_STATUS[s] || ['b-neutral', s]));
const route2 = (src, dst, srcTitle = '', dstTitle = '') => `<span class="route"><span class="pill-type"${srcTitle ? ` title="${h(srcTitle)}"` : ''}>${h(T(src))}</span>${I('arrow')}<span class="pill-type"${dstTitle ? ` title="${h(dstTitle)}"` : ''}>${h(T(dst))}</span></span>`;
const field = (label, control, { help = '', err = '', opt = false, cls = 'c-3', id = '' } = {}) => `<div class="field ${cls}">
  <label class="label"${id ? ` for="${id}"` : ''}>${h(label)}${opt ? ' <span class="opt">optional</span>' : ''}</label>${control}
  ${err ? `<p class="err-text" id="${id}-err">${I('alert')}${h(err)}</p>` : help ? `<p class="help">${help}</p>` : ''}</div>`;
const select = (id, opts, val, attrs = '') => `<select class="select" id="${id}" ${attrs}>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${h(v)}"${String(v) === String(val) ? ' selected' : ''}>${h(t)}</option>`; }).join('')}</select>`;
const sw = (id, checked, label, attrs = '') => `<label class="switch"><input type="checkbox" role="switch" id="${id}" ${checked ? 'checked' : ''} ${attrs}><span class="track"></span><span>${h(label)}</span></label>`;
const stateBlock = (kind, title, text, action = '') => `<div class="state" role="${kind === 'error' ? 'alert' : 'status'}">
  <div class="state-ic ${kind === 'error' ? 'err' : kind === 'ok' ? 'ok' : ''}">${I(kind === 'error' ? 'alert' : kind === 'ok' ? 'checkc' : kind === 'filter' ? 'filter' : 'inbox')}</div>
  <h3>${h(title)}</h3><p>${text}</p>${action}</div>`;
const skelRows = (n, cols) => Array.from({ length: n }, () => `<tr>${Array.from({ length: cols }, (_, i) => `<td><div class="skel" style="height:14px;width:${[70, 85, 55, 60, 45, 45][i % 6]}%"></div></td>`).join('')}</tr>`).join('');
const btnLoading = (b, txt) => { if (!b) return; b.dataset.label = b.innerHTML; b.classList.add('is-loading'); b.setAttribute('aria-busy', 'true'); b.disabled = true; b.innerHTML = `${I('loader', 'spin')}${txt}`; };
const btnReset = b => { if (!b || b.dataset.label == null) return; b.classList.remove('is-loading'); b.removeAttribute('aria-busy'); b.disabled = false; b.innerHTML = b.dataset.label; delete b.dataset.label; };
const retryBtn = (attr = 'data-retry') => `<button class="btn btn-secondary" ${attr}>${I('refresh')}Retry</button>`;

function toast(msg, kind = 'ok', action = '') {
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = `${I(kind === 'ok' ? 'checkc' : 'xc', kind === 'ok' ? 'ok' : 'bad')}<span>${msg}</span>${action}<button class="btn btn-ghost btn-icon" aria-label="Dismiss notification" title="Dismiss">${I('x')}</button>`;
  $('#toasts').appendChild(el); const kill = () => el.remove();
  el.querySelector('button[aria-label]').onclick = kill; setTimeout(kill, 5000);
}

/** One modal for confirms and forms: traps focus; Esc / Cancel / scrim click close it unless a request is in flight. */
function modal({ icon = 'info', tone = '', title, sub = '', body = '', confirm = 'Confirm', busy: busyText = 'Saving…', danger = false, lg = false, onOpen, onSubmit }) {
  return new Promise(resolve => {
    const prev = document.activeElement; const sc = document.createElement('div'); sc.className = 'scrim';
    sc.innerHTML = `<form class="modal${lg ? ' modal-lg' : ''}" role="dialog" aria-modal="true" aria-labelledby="m-t" novalidate>
      <div class="modal-head"><div class="state-ic ${tone}">${I(icon)}</div><div><h2 class="t-section" id="m-t">${title}</h2>${sub ? `<p class="t-body2" style="margin:4px 0 0">${sub}</p>` : ''}</div></div>
      <div class="m-alert" aria-live="assertive"></div>${body}
      <div class="btn-group"><button type="button" class="btn btn-secondary" data-r="0">Cancel</button><button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-r="1">${confirm}</button></div></form>`;
    document.body.appendChild(sc);
    const form = $('form', sc); let busy = false;
    const close = v => { if (busy) return; sc.remove(); if (prev && prev.isConnected) prev.focus(); resolve(v); };
    const ctx = {
      form, close,
      error(msg) { $('.m-alert', form).innerHTML = msg ? `<div class="alert alert-danger" role="alert">${I('alert')}<div>${h(msg)}</div></div>` : ''; },
      fieldError(id, msg) { const i = $('#' + id, form); if (!i) return; i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', id + '-err'); i.closest('.field').insertAdjacentHTML('beforeend', `<p class="err-text" id="${id}-err">${I('alert')}${h(msg)}</p>`); },
      clearErrors() { $$('.err-text', form).forEach(x => x.remove()); $$('[aria-invalid]', form).forEach(x => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); }); ctx.error(''); },
    };
    sc.addEventListener('mousedown', e => { if (e.target === sc) close(false); });
    form.addEventListener('input', e => {   // an edited field drops its error until the next submit
      const t = e.target; if (!t.hasAttribute('aria-invalid')) return;
      t.removeAttribute('aria-invalid'); t.removeAttribute('aria-describedby'); $(`#${CSS.escape(t.id)}-err`, form)?.remove();
    });
    $('[data-r="0"]', form).onclick = () => close(false);
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (busy) return;
      if (!onSubmit) return close(true);
      const btn = $('[data-r="1"]', form); btnLoading(btn, busyText); busy = true;
      let out = false;
      try { out = await onSubmit(ctx); } catch (err) { if (err.status !== 401) ctx.error(err.message); out = false; }
      busy = false;
      if (out !== false) return close(out === undefined ? true : out);
      btnReset(btn);
    });
    sc.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
      if (e.key === 'Tab') {
        const f = $$('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]', sc).filter(x => x.offsetParent !== null);
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    if (onOpen) onOpen(form);
    ($('input:not([type=hidden]):not([type=radio]):not([disabled])', form) || $('[data-r="1"]', form)).focus();
  });
}
const confirmModal = ({ title, body, confirm, danger = true, icon }) =>
  modal({ icon: icon || (danger ? 'trash' : 'info'), tone: danger ? 'err' : '', title, sub: body, confirm, danger });

/* ======================= ROUTER ======================= */
const TITLES = { overview: 'Overview', config: 'Configuration', logs: 'System logs', users: 'Users & access' };
function parseHash() {
  const [p, qs] = (location.hash.replace(/^#\/?/, '') || '').split('?');
  return { p: p || 'overview', q: new URLSearchParams(qs || '') };
}
window.addEventListener('hashchange', () => route());

function route() {
  if (!S.user) return renderLogin();
  const { p, q } = parseHash();
  let r = TITLES[p] ? p : 'overview';
  if (r === 'users' && !isAdmin()) r = 'overview';
  if (r !== p) history.replaceState(null, '', '#/' + r);
  if (r === 'logs') { applyLogQuery(q); syncLogHash(); }
  const entering = r !== S.route || !$('.app');
  S.route = r;
  if (!$('.app')) { $('#root').innerHTML = shell(); bindShell(); }
  paintShell();
  renderPage();
  if (entering) { window.scrollTo(0, 0); enter(r); }
}
function enter(r) {
  clearInterval(liveTimer);
  if (r === 'overview') { if (!S.meta.loaded) loadMeta(); loadOverview(); }
  if (r === 'config' && !S.dirty) loadConfig();
  if (r === 'logs') { if (!S.meta.loaded) loadMeta(); loadLogs(); setLive(); }
  if (r === 'users') loadUsers();
}
function renderPage() {
  const v = { overview: viewOverview, config: viewConfig, logs: viewLogs, users: viewUsers }[S.route]();
  const pg = $('#page'); const fresh = pg.cloneNode(false); fresh.innerHTML = v; pg.replaceWith(fresh); // drops old listeners
  ({ overview: bindOverview, config: bindConfig, logs: bindLogs, users: bindUsers })[S.route]();
}

/* ======================= SESSION ======================= */
let tick = null, liveTimer = null, lostOnce = false;
function signedIn(data, { announce = true } = {}) {
  const { token, ...user } = data;
  if (token) S.token = token;
  S.user = user; lostOnce = false;
  session.set({ token: S.token, user });
  clearInterval(tick); tick = setInterval(onTick, 20000);
  checkAgent();
  if (announce) toast(`Signed in as <strong>${h(user.display_name || user.username)}</strong>`);
}
function signOut(note = '') {
  clearInterval(tick); clearInterval(liveTimer); session.clear();
  S = freshState(); S.loginNote = note;
  $$('.scrim').forEach(x => x.remove());
  history.replaceState(null, '', location.pathname + location.search);
  renderLogin();
}
function sessionLost() {
  if (lostOnce || !S.user) return; lostOnce = true;
  signOut('Your session ended: it expired, or an administrator changed your password or revoked your access. Sign in again to continue.');
}
async function onTick() {
  if (document.hidden || !S.user) return;
  await refreshMe();
  if (!S.user) return;
  checkAgent();
  if (S.route === 'overview') loadOverview(true);
}
async function refreshMe() {
  try {
    const me = await api('/api/auth/me');
    const roleChanged = me.role !== S.user.role;
    S.user = me; session.set({ token: S.token, user: me });
    if (roleChanged) {
      toast(`Your access changed to <strong>${h(ROLE[me.role]?.[1] || me.role)}</strong>`);
      S.us.loaded = false;
      $('#root').innerHTML = shell(); bindShell(); route();
    } else paintUser();
  } catch { /* 401 is handled by api(); network errors show in the agent badge */ }
}
async function checkAgent() {
  try { const d = await api('/health'); S.agent = { ok: true, version: d.version || '', host: d.host || '' }; }
  catch (e) { if (e.status === 401) return; S.agent = { ...S.agent, ok: false }; }
  paintAgent();
}

/* ======================= LOGIN ======================= */
function viewLogin(err = '') {
  return `<main class="login">
  <section class="login-art" aria-hidden="true">
    <div class="brand"><div class="brand-mark">${I('flow')}</div><div><div class="brand-name">FileFlow</div><div class="brand-sub">Agent Dashboard</div></div></div>
    <div><h1>Every file, moved, verified and logged.</h1><p>Schedule transfers between local disks, SFTP, FTP, SCP, HDFS and S3 — with dedupe, verification and alerts on every run.</p>
    <div class="flow"><span class="node">${I('folder')}LOCAL</span><span class="arrow">${I('arrow')}</span><span class="node">${I('shieldc')}verify</span><span class="arrow">${I('arrow')}</span><span class="node">${I('server')}SFTP</span></div></div>
    <p class="t-meta">Agent on <span class="mono">${h(location.host)}</span></p>
  </section>
  <section class="login-form-wrap">
    <form class="login-card" id="login-form" novalidate>
      <div><div class="brand-mark" style="margin-bottom:24px">${I('flow')}</div><h1 class="t-page">Sign in to FileFlow</h1><p class="t-body2" style="margin:4px 0 0">Use the account an administrator created for you.</p></div>
      ${S.loginNote && !err ? `<div class="alert alert-info" role="status">${I('info')}<div>${h(S.loginNote)}</div></div>` : ''}
      ${err ? `<div class="alert alert-danger" role="alert">${I('alert')}<div><strong>Sign-in failed.</strong> ${h(err)}</div></div>` : ''}
      <div class="stack" style="gap:16px">
        ${field('Username', `<div class="input-wrap"><input class="input" id="u" name="u" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="e.g. admin"></div>`, { id: 'u', cls: '' })}
        ${field('Password', `<div class="input-wrap has-action"><input class="input" id="p" name="p" type="password" autocomplete="current-password" placeholder="Enter password"><button type="button" class="btn btn-ghost btn-icon input-action" id="pw-toggle" aria-label="Show password" title="Show password">${I('eye')}</button></div>`, { id: 'p', cls: '' })}
      </div>
      <button class="btn btn-primary btn-block" type="submit" id="login-btn">Sign in</button>
      <div class="roles">
        <div class="role">${I('shield')}<div><strong>Admin</strong><span>Edit jobs · manage users</span></div></div>
        <div class="role">${I('eye')}<div><strong>Viewer</strong><span>Read-only access</span></div></div>
      </div>
    </form>
  </section></main>`;
}
function renderLogin(err = '', username = '') {
  $('#root').innerHTML = viewLogin(err); document.title = 'Sign in · FileFlow';
  const f = $('#login-form');
  $('#pw-toggle').onclick = e => { const p = $('#p'); const show = p.type === 'password'; p.type = show ? 'text' : 'password'; const b = e.currentTarget; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.title = show ? 'Hide password' : 'Show password'; b.innerHTML = I(show ? 'eyeoff' : 'eye'); };
  f.onsubmit = async e => {
    e.preventDefault(); const u = $('#u').value.trim(), p = $('#p').value;
    $$('.err-text', f).forEach(x => x.remove()); $$('[aria-invalid]', f).forEach(x => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
    let bad = false;
    [['u', u, 'Enter your username'], ['p', p, 'Enter your password']].forEach(([id, v, m]) => { if (!v) { bad = true; const i = $('#' + id); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', id + '-err'); i.closest('.field').insertAdjacentHTML('beforeend', `<p class="err-text" id="${id}-err">${I('alert')}${m}</p>`); } });
    if (bad) { $('[aria-invalid]', f).focus(); return; }
    const b = $('#login-btn'); btnLoading(b, 'Signing in…');
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { username: u, password: p }, auth: false });
      S.loginNote = ''; signedIn(data);
      route();
    } catch (err2) {
      renderLogin(err2.status === 401 ? 'Username or password is incorrect.' : err2.message, u); $('#p').focus();
    }
  };
  if (username) $('#u').value = username; else $('#u').focus();
}

/* ======================= SHELL ======================= */
function shell() {
  const nav = [['overview', 'dashboard', 'Overview'], ['config', 'sliders', 'Configuration'], ['logs', 'terminal', 'System logs']];
  const link = ([r, ic, t]) => `<a href="#/${r}" data-nav="${r}" title="${t}">${I(ic)}<span>${t}</span><span class="count" data-count="${r}" hidden></span></a>`;
  return `<div class="app">
  <aside class="sidebar" aria-label="Primary">
    <div class="brand"><div class="brand-mark">${I('flow')}</div><div><div class="brand-name">FileFlow</div><div class="brand-sub">Agent Dashboard</div></div></div>
    <div class="nav-label">Workspace</div>
    <nav class="nav" aria-label="Workspace">${nav.map(link).join('')}</nav>
    ${isAdmin() ? `<div class="nav-label">Administration</div><nav class="nav" aria-label="Administration">${link(['users', 'users', 'Users & access'])}</nav>` : ''}
    <div class="side-foot"><div class="agent" id="side-agent"><span class="dot wait" aria-hidden="true"></span><span>Checking agent…</span></div><div class="agent" id="side-ver"></div></div>
  </aside>
  <div class="main">
    <header class="topbar">
      <div><div class="crumb" id="crumb"></div></div>
      <div class="spacer"></div>
      <span id="agent-badge" class="hide-sm">${badge('b-neutral', 'Checking agent')}</span>
      <div class="user" id="user-chip"></div>
      <button class="btn btn-ghost btn-icon" id="change-pw" aria-label="Change your password" title="Change password">${I('key')}</button>
      <button class="btn btn-secondary" id="signout">${I('logout')}<span class="hide-sm">Sign out</span></button>
    </header>
    <main class="content" id="page"></main>
  </div></div>`;
}
function bindShell() {
  $('#signout').onclick = async () => {
    if (S.dirty && !await confirmModal({ title: 'Sign out with unsaved changes?', body: 'Your configuration edits will be lost.', confirm: 'Sign out', icon: 'logout' })) return;
    signOut();
  };
  $('#change-pw').onclick = changeOwnPassword;
  paintAgent();
}
function paintShell() {
  $$('.nav a').forEach(a => a.dataset.nav === S.route ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#crumb').textContent = `FileFlow / ${TITLES[S.route]}`;
  document.title = `${TITLES[S.route]} · FileFlow`;
  paintUser(); paintCounts();
}
function paintUser() {
  const u = S.user; const chip = $('#user-chip'); if (!chip || !u) return;
  // The seeded super admin's display name is its role label; show the username rather than "Super admin / Super admin".
  const name = u.display_name && u.display_name !== ROLE[u.role]?.[1] ? u.display_name : u.username;
  chip.innerHTML = `<div class="avatar r-${h(u.role)}" aria-hidden="true">${h(name[0].toUpperCase())}</div><div class="user-meta hide-sm"><div class="user-name">${h(name)}</div>${roleBadge(u.role)}</div>`;
}
function paintCounts() {
  const setCount = (r, n, err = false, title = '') => { const el = $(`[data-count="${r}"]`); if (!el) return; el.hidden = n == null || (err && !n); el.textContent = n ?? ''; el.classList.toggle('err', err); el.title = title; };
  setCount('config', S.cfg.loaded && S.dirty ? S.jobs.length : S.meta.loaded ? S.meta.jobs.length : null, false, 'Jobs');
  if (S.lg.loaded) { const n = S.lg.entries.filter(x => x.level === 'ERROR' && x.t > srvNow() - DAY).length; setCount('logs', n, true, `${n} errors in the last 24 hours`); }
  if (S.us.loaded) setCount('users', S.us.list.filter(u => u.is_active).length, false, 'Active users');
}
function paintAgent() {
  const a = S.agent, b = $('#agent-badge'), side = $('#side-agent'), ver = $('#side-ver');
  if (!b) return;
  b.innerHTML = a.ok === null ? badge('b-neutral', 'Checking agent') : a.ok ? badge('b-success', 'Agent online', true, 'Health check passed') : badge('b-danger', 'Agent unreachable', true, 'The last health check failed');
  side.innerHTML = `<span class="dot ${a.ok === null ? 'wait' : a.ok ? '' : 'off'}" aria-hidden="true"></span><span>${a.ok === null ? 'Checking agent…' : a.ok ? `Agent online${a.host ? ' · <span class="mono">' + '</span>' : ''}` : 'Agent unreachable'}</span>`;
  ver.innerHTML = a.version ? `<span class="mono">FileFlow v${h(a.version)}</span>` : '';
}

/* ======================= DATA: JOBS (shared) ======================= */
async function loadMeta() {
  try { const d = await api('/jobs'); S.meta = { jobs: d.jobs || [], loaded: true, error: '' }; }
  catch (e) { if (e.status === 401) return; S.meta = { ...S.meta, loaded: true, error: e.message }; }
  paintCounts();
  if (S.route === 'overview') { paintRegion('#jobs-health', viewJobHealth); syncJobSelect(); }
  if (S.route === 'logs' && S.lg.loaded) refreshLogRegions();
}
const knownJobIds = () => [...new Set([...S.meta.jobs.map(j => j.job_id), ...(S.ov.jobStats || []).map(j => j.job_id)])].filter(Boolean);
function paintRegion(sel, fn) { const el = $(sel); if (el) el.innerHTML = fn(); }

/* ======================= OVERVIEW ======================= */
async function loadOverview(silent = false) {
  const jobs = api('/stats/jobs').then(d => { S.ov.jobStats = d.jobs || []; }).catch(() => { if (!S.ov.jobStats) S.ov.jobStats = []; });
  const stats = api('/stats/summary').then(d => { S.ov.stats = d; S.ov.statsErr = ''; }).catch(e => { S.ov.statsErr = e.message; });
  const tx = loadTransfers(silent);
  await Promise.all([jobs, stats]);
  if (S.route !== 'overview') return;
  paintRegion('#kpis', viewKpis); paintRegion('#jobs-health', viewJobHealth); syncJobSelect();
  await tx;
}
async function loadTransfers(silent = false) {
  if (!silent) { S.ov.txLoading = true; paintRegion('#tx-results', viewTxTable); }
  const q = new URLSearchParams({ page: S.page, page_size: 20 });
  Object.entries(S.tf).forEach(([k, v]) => { if (v) q.set(k, v); });
  try { S.ov.tx = await api(`/transfers?${q}`); S.ov.txErr = ''; }
  catch (e) { if (!silent || !S.ov.tx) S.ov.txErr = e.message; }
  S.ov.txLoading = false;
  if (S.route === 'overview') paintRegion('#tx-results', viewTxTable);
}
const TF_LABELS = { job_id: 'Job', file_name: 'File', status: 'Status', source_type: 'Source', dest_type: 'Destination', date_from: 'From', date_to: 'To' };
const STATUS_OPTS = [['success', 'Sent'], ['unverified', 'Sent (unverified)'], ['failed', 'Failed'], ['pending', 'Pending'], ['skipped', 'Duplicate']];
function viewOverview() {
  const f = S.tfDraft;
  const active = Object.entries(S.tf).filter(([, v]) => v);
  const tagVal = (k, v) => k === 'status' ? (Object.fromEntries(STATUS_OPTS)[v] || v) : /type$/.test(k) ? T(v) : v;
  return `<div class="page-head"><div><h1 class="t-page">Overview</h1><p class="t-body2" style="margin:4px 0 0">Transfer activity across all jobs</p></div>
    <button class="btn btn-secondary" id="ov-refresh">${I('refresh')}Refresh</button></div>
  <section class="kpis" id="kpis" aria-label="Key metrics">${viewKpis()}</section>
  <section class="card" aria-labelledby="jh-h" id="jobs-health">${viewJobHealth()}</section>
  <section class="card" aria-labelledby="rt-h">
    <div class="card-head"><div><h2 class="t-section" id="rt-h">Recent transfers</h2><div class="t-meta sub">Every file each job moved, newest first</div></div></div>
    <form class="filters" id="tx-form" role="search" aria-label="Filter transfers">
      <div class="grid">
        ${field('Job', `<span id="f-job-wrap">${jobSelect(f.job_id)}</span>`, { id: 'f-job', cls: 'c-3' })}
        ${field('File name', `<div class="input-wrap">${I('search')}<input class="input" id="f-file" data-tf="file_name" value="${h(f.file_name)}" placeholder="e.g. report.xlsx" autocomplete="off"></div>`, { id: 'f-file', cls: 'c-3' })}
        ${field('Status', select('f-status', [['', 'All statuses'], ...STATUS_OPTS], f.status, 'data-tf="status"'), { id: 'f-status', cls: 'c-2' })}
        ${field('Source', select('f-src', [['', 'All sources'], ...TYPES.map(t => [t, T(t)])], f.source_type, 'data-tf="source_type"'), { id: 'f-src', cls: 'c-2' })}
        ${field('Destination', select('f-dst', [['', 'All destinations'], ...TYPES.map(t => [t, T(t)])], f.dest_type, 'data-tf="dest_type"'), { id: 'f-dst', cls: 'c-2' })}
        ${field('From date', `<input class="input" type="date" id="f-from" data-tf="date_from" value="${h(f.date_from)}">`, { id: 'f-from', cls: 'c-3' })}
        ${field('To date', `<input class="input" type="date" id="f-to" data-tf="date_to" value="${h(f.date_to)}">`, { id: 'f-to', cls: 'c-3' })}
        <div class="c-6 actions"><button type="button" class="btn btn-ghost" id="tx-clear">${I('x')}Clear</button><button type="submit" class="btn btn-primary">${I('search')}Apply filters</button></div>
      </div>
      ${active.length ? `<div class="active-filters"><span class="t-meta">Active:</span>${active.map(([k, v]) => `<span class="tag">${TF_LABELS[k]}: ${h(tagVal(k, v))}<button type="button" data-untf="${k}" aria-label="Remove ${TF_LABELS[k]} filter" title="Remove filter">${I('x')}</button></span>`).join('')}</div>` : ''}
    </form>
    <div id="tx-results">${viewTxTable()}</div>
  </section>`;
}
const jobSelect = val => { const ids = knownJobIds(); if (val && !ids.includes(val)) ids.push(val); return select('f-job', [['', 'All jobs'], ...ids.sort()], val, 'data-tf="job_id"'); };
function syncJobSelect() { const w = $('#f-job-wrap'); if (w && document.activeElement?.id !== 'f-job') w.innerHTML = jobSelect(S.tfDraft.job_id); }

function viewKpis() {
  const st = S.ov.stats, err = S.ov.statsErr, loading = !st && !err;
  const kpi = (ic, cls, label, v, sub) => `<article class="card kpi"><div class="kpi-ic ${cls}">${I(ic)}</div><div><div class="t-over">${label}</div>${loading ? '<div class="skel" style="height:32px;width:80px;margin-top:6px"></div>' : `<div class="kpi-v">${st ? (v ?? 0).toLocaleString() : '—'}</div>`}<div class="t-meta">${err && !st ? 'Couldn’t load' : sub}</div></div></article>`;
  return kpi('layers', 'i-brand', 'Transfers', st?.total_jobs, 'Files recorded · all time')
    + kpi('checkc', 'i-success', 'Succeeded', st?.successful_transfers, 'Delivered and verified')
    + kpi('skip', 'i-warning', 'Duplicates', st?.duplicate_skips, 'Skipped, already sent')
    + kpi('xc', 'i-danger', 'Failed', st?.failed_transfers, 'Files that didn’t arrive');
}
function viewJobHealth() {
  const head = `<div class="card-head"><div><h2 class="t-section" id="jh-h">Jobs</h2><div class="t-meta sub">Schedule and latest transfer per job</div></div><a class="link" href="#/config">${canEdit() ? 'Manage jobs' : 'View job settings'}</a></div>`;
  const th = '<thead><tr><th>Job</th><th>State</th><th>Route</th><th>Schedule</th><th>Last transfer</th><th class="num">Files</th><th><span class="sr-only">Logs</span></th></tr></thead>';
  if (!S.meta.loaded) return head + `<div class="table-wrap" aria-busy="true"><table class="tbl">${th}<tbody>${skelRows(3, 7)}</tbody></table></div>`;
  if (S.meta.error) return head + stateBlock('error', 'Couldn’t load jobs', `The agent API at <span class="code-inline">/jobs</span> answered: ${h(S.meta.error)}`, retryBtn('data-retry-meta'));
  if (!S.meta.jobs.length) return head + stateBlock('empty', 'No jobs configured', 'A job watches a source path on a schedule and moves matching files to a destination.', canEdit() ? `<a class="btn btn-secondary" href="#/config">${I('sliders')}Configure jobs</a>` : '');
  const stats = Object.fromEntries((S.ov.jobStats || []).map(s => [s.job_id, s]));
  return head + `<div class="table-wrap"><table class="tbl">${th}<tbody>
  ${S.meta.jobs.map(j => {
    const s = stats[j.job_id]; const t = parseUTC(s?.last_time);
    return `<tr><td class="mono" style="font-weight:600">${h(j.job_id)}</td><td>${j.enabled ? badge('b-success', 'Enabled') : badge('b-neutral', 'Disabled')}</td>
    <td>${route2(j.source?.type, j.destination?.type, j.source?.path, j.destination?.path)}</td>
    <td><span class="mono">${h(j.schedule)}</span> <span class="t-meta">· ${cronText(j.schedule)}</span></td>
    <td>${s ? `${txBadge(s.last_status)} <span class="t-meta" title="${t ? h(new Date(t).toLocaleString()) : ''}">${ago(t)}</span>` : '<span class="t-meta">Never</span>'}</td>
    <td class="num">${s ? s.total.toLocaleString() : '0'}${s?.failed ? ` <span class="t-meta">· ${s.failed.toLocaleString()} failed</span>` : ''}</td>
    <td class="num"><a class="link" href="#/logs?job=${encodeURIComponent(j.job_id)}">View logs</a></td></tr>`;
  }).join('')}
  </tbody></table></div>`;
}
function viewTxTable() {
  const head = '<thead><tr><th>Job ID</th><th>File name</th><th>Status</th><th>Executed</th><th>Route</th><th class="num">Size</th></tr></thead>';
  const d = S.ov.tx;
  if (!d && !S.ov.txErr) return `<div class="table-wrap" aria-busy="true"><table class="tbl">${head}<tbody>${skelRows(6, 6)}</tbody></table></div><span class="sr-only" role="status">Loading transfers</span>`;
  if (S.ov.txErr) return stateBlock('error', 'Couldn’t load transfers', `The agent API at <span class="code-inline">/transfers</span> answered: ${h(S.ov.txErr)}`, retryBtn());
  const rows = d.transfers || [];
  const filtered = Object.values(S.tf).some(Boolean);
  if (!rows.length && !filtered) return stateBlock('empty', 'No transfers yet', 'Transfers appear here after an enabled job finds and moves a file.', `<a class="btn btn-secondary" href="#/config">${I('sliders')}${canEdit() ? 'Configure jobs' : 'View jobs'}</a>`);
  if (!rows.length) return stateBlock('filter', 'No transfers match these filters', 'Try a wider date range or remove a filter.', `<button type="button" class="btn btn-secondary" id="tx-clear2">${I('x')}Clear filters</button>`);
  const from = (d.page - 1) * d.page_size + 1, to = from + rows.length - 1;
  return `<div class="table-wrap"${S.ov.txLoading ? ' aria-busy="true"' : ''}><table class="tbl">${head}<tbody>${rows.map(t => {
    const ts = parseUTC(t.execution_time);
    return `<tr>
    <td class="mono" style="font-weight:600">${h(t.job_id)}</td><td class="mono ellip" title="${h(t.source_path || t.file_name)}">${h(t.file_name)}</td>
    <td>${txBadge(t.transfer_status, t.failure_reason || '')}</td>
    <td>${ts ? `${fDT(ts)} <span class="t-meta">· ${ago(ts)}</span>` : '—'}</td>
    <td>${route2(t.source_type, t.destination_type, t.source_path, t.destination_path)}</td>
    <td class="num">${fSize(t.file_size)}</td></tr>`;
  }).join('')}</tbody></table></div>
  <div class="table-foot"><span class="t-meta">Showing ${from.toLocaleString()}–${to.toLocaleString()} of ${d.total.toLocaleString()}</span>
    <div class="btn-group"><button type="button" class="btn btn-secondary" data-pg="-1" ${d.page <= 1 ? 'disabled' : ''}>Previous</button><button type="button" class="btn btn-secondary" data-pg="1" ${d.page >= d.pages ? 'disabled' : ''}>Next</button></div></div>`;
}
function bindOverview() {
  const reload = () => { S.page = 1; renderPage(); loadTransfers(); };
  const apply = () => { S.tf = { ...S.tfDraft }; reload(); };
  const clear = () => { S.tf = { ...EMPTY_TF }; S.tfDraft = { ...EMPTY_TF }; reload(); };
  $('#tx-form').onsubmit = e => { e.preventDefault(); apply(); };
  $('#tx-form').addEventListener('input', e => { const k = e.target.dataset.tf; if (k) S.tfDraft[k] = e.target.value.trim(); });
  $('#tx-form').addEventListener('change', e => { const k = e.target.dataset.tf; if (k && e.target.tagName === 'SELECT') { S.tfDraft[k] = e.target.value; const idv = e.target.id; apply(); $('#' + idv)?.focus(); } });
  $('#tx-clear').onclick = clear;
  $('#page').addEventListener('click', e => {
    if (e.target.closest('#tx-clear2')) return clear();
    const u = e.target.closest('[data-untf]'); if (u) { S.tf[u.dataset.untf] = ''; S.tfDraft = { ...S.tf }; return reload(); }
    const pg = e.target.closest('[data-pg]'); if (pg) { S.page = Math.max(1, S.page + +pg.dataset.pg); return loadTransfers(); }
    if (e.target.closest('[data-retry]')) return loadTransfers();
    if (e.target.closest('[data-retry-meta]')) { S.meta.loaded = false; paintRegion('#jobs-health', viewJobHealth); return loadMeta(); }
  });
  $('#ov-refresh').onclick = async e => { const b = e.currentTarget; btnLoading(b, 'Refreshing…'); await Promise.all([loadOverview(true), loadMeta()]); btnReset($('#ov-refresh')); };
}

/* ======================= CONFIGURATION ======================= */
const CONN_PORTS = { sftp: 22, ftp: 21, scp: 22 };
const S3_KEYS = ['region', 'access_key', 'secret_key', 'endpoint_url'];
const MANAGED_CONN = new Set(['host', 'port', 'username', 'password', 'tls', 'bucket', ...S3_KEYS]);
const SCRIPT_DESTS = ['sftp', 'scp', 'local'];
const AFTER = [['none', 'Keep source file'], ['move', 'Move to folder'], ['delete', 'Delete source file']];
const TF_MODES = [['last', 'Created within the last…'], ['before', 'Created before … ago'], ['range', 'Created within a date/time range']];
const TF_UNITS = [['minutes', 'Minutes'], ['hours', 'Hours'], ['days', 'Days']];
const TF_STAMP = [['created_or_modified', 'Creation time, else last-modified'], ['created', 'Creation time only (skip files without it)'], ['modified', 'Last-modified time']];
const VERIFY = [['size_match', 'Size match'], ['file_exists', 'File exists'], ['checksum_match', 'Checksum match']];
const ALERTS = [['success', 'Success'], ['warning', 'Warning'], ['error', 'Error'], ['info', 'Nothing new']];
const DEFAULT_NOTIFY = ['success', 'warning', 'error'];
const STEPS = [
  ['compress', 'GZ compress', 'Compress the file with gzip (.gz)'],
  ['decompress', 'GZ decompress', 'Decompress a .gz file'],
  ['zip', 'ZIP archive', 'Package the file into a .zip archive'],
  ['compress_bz2', 'BZ2 compress', 'Compress the file with bzip2 (.bz2)'],
  ['rename', 'Prefix rename', 'Prepend the job ID to the file name'],
  ['timestamp', 'Timestamp', 'Prepend a YYYYMMDD_ date to the file name'],
  ['bash_script', 'Custom script', 'Run a script on the FileFlow server — gets the file path as $1'],
];
const STEP_LABEL = Object.fromEntries(STEPS.map(([v, l]) => [v, l]));

// ISO datetime from /jobs → <input type="datetime-local"> value, shown as wall time in `tz`
function toLocalInput(value, tz) {
  if (!value) return '';
  const s = String(value);
  if (!/([zZ]|[+-]\d\d:?\d\d)$/.test(s)) return s.replace(' ', 'T').slice(0, 19);
  try {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(s)).replace(' ', 'T');
  } catch { return s.slice(0, 19); }
}
function normConn(c) {
  c = c || {}; const extra = {};
  Object.entries(c).forEach(([k, v]) => { if (!MANAGED_CONN.has(k) && v !== null && v !== undefined) extra[k] = v; });  // e.g. key_file: kept as-is
  return {
    host: c.host ?? '', port: c.port ?? '', username: c.username ?? '', password: c.password ?? '', tls: String(c.tls) === 'true',
    region: c.region ?? '', access_key: c.access_key ?? '', secret_key: c.secret_key ?? '', endpoint_url: c.endpoint_url ?? '', extra,
  };
}
/** The S3 connector reads the bucket from the job side or from its connection block: edit it in one
 *  field, and remember where it came from so saving keeps the YAML layout. */
const bucketOf = side => ({ bucket: side.bucket ?? side.connection?.bucket ?? '', bucket_in_conn: side.bucket == null && side.connection?.bucket != null });
function normJob(j) {
  const s = j.source || {}, d = j.destination || {}, p = j.processing || {}, b = j.backup || {}, n = j.notifications || {}, tf = s.time_filter;
  const steps = p.steps || []; const bash = steps.find(x => x.startsWith('bash_script:'));
  const tz = tf?.timezone || 'UTC';
  return {
    job_id: j.job_id || '', enabled: !!j.enabled, schedule: j.schedule || '', path_timezone: j.path_timezone || 'UTC',
    source: {
      type: s.type || 'local', path: s.path ?? '', file_pattern: s.file_pattern ?? '', config_ref: s.config_ref ?? '', ...bucketOf(s), recursive: !!s.recursive,
      post_transfer_action: s.post_transfer_action || 'none', move_to: s.move_to ?? '', connection: normConn(s.connection),
      time_filter: { enabled: !!tf?.enabled, mode: tf?.mode || 'last', value: tf?.value ?? '', unit: tf?.unit || 'minutes', start: toLocalInput(tf?.start, tz), end: toLocalInput(tf?.end, tz), timezone: tz, timestamp: tf?.timestamp || 'created_or_modified' },
    },
    destination: { type: d.type || 'local', path: d.path ?? '', config_ref: d.config_ref ?? '', ...bucketOf(d), post_upload_script: d.post_upload_script ?? '', connection: normConn(d.connection) },
    processing: { enabled: !!p.enabled, steps: steps.map(x => x.startsWith('bash_script:') ? 'bash_script' : x), script: bash ? bash.slice('bash_script:'.length) : '' },
    backup: { enabled: !!b.enabled, location: b.location ?? '', retention_days: b.retention_days ?? '' },
    verification: { method: j.verification?.method || 'size_match' },
    notifications: {
      notify_on: n.notify_on || [...DEFAULT_NOTIFY],
      slack: { enabled: !!n.slack?.enabled, channel: n.slack?.channel ?? '', url: n.slack?.url ?? '' },
      email: { enabled: !!n.email?.enabled, to: (n.email?.to || []).join(', '), subject: n.email?.subject ?? '', url: n.email?.url ?? '' },
    },
  };
}
function newJob(id) {
  return normJob({ job_id: id, enabled: false, schedule: '*/5 * * * *', source: { type: 'local', path: '' }, destination: { type: 'local', path: '' }, processing: { enabled: false, steps: [] }, backup: { enabled: false }, verification: { method: 'size_match' } });
}

/* ---- YAML out: every string as a JSON (= YAML double-quoted) scalar, so regexes, ${VARS} and symbols survive ---- */
const yv = v => v === null || v === undefined ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : JSON.stringify(typeof v === 'object' ? v : String(v));
const tr = v => String(v ?? '').trim();
function connOut(type, c, bucket = '') {
  const out = {};
  if (type === 's3' && bucket) out.bucket = bucket;
  if (CONN_PORTS[type]) {
    if (tr(c.host)) out.host = tr(c.host);
    out.port = parseInt(c.port, 10) || CONN_PORTS[type];
    if (tr(c.username)) out.username = tr(c.username);
    if (c.password) out.password = String(c.password);
    if (type === 'ftp' && c.tls) out.tls = true;
  } else if (type === 's3') {
    S3_KEYS.forEach(k => { const v = k === 'secret_key' ? String(c[k] ?? '') : tr(c[k]); if (v) out[k] = v; });
  }
  Object.assign(out, c.extra || {});
  return Object.keys(out).length ? out : null;
}
function tfOut(tf) {
  const range = tf.mode === 'range';
  const value = !range && tf.value !== '' && tf.value != null ? Number(tf.value) : null;
  if (!tf.enabled && value === null && !(range && (tf.start || tf.end))) return null;
  const o = { enabled: !!tf.enabled, mode: tf.mode };
  if (value !== null) o.value = value;
  if (!range) o.unit = tf.unit;
  if (range && tf.start) o.start = tf.start;
  if (range && tf.end) o.end = tf.end;
  o.timezone = tr(tf.timezone) || 'UTC'; o.timestamp = tf.timestamp;
  return o;
}
function jobsToYaml(jobs) {
  const L = ['jobs:']; const w = (ind, k, v) => L.push(`${' '.repeat(ind)}${k}: ${yv(v)}`);
  const block = (ind, k, obj) => { L.push(`${' '.repeat(ind)}${k}:`); Object.entries(obj).forEach(([kk, vv]) => w(ind + 2, kk, vv)); };
  jobs.forEach(j => {
    L.push(`  - job_id: ${yv(tr(j.job_id))}`);
    w(4, 'enabled', !!j.enabled); w(4, 'schedule', tr(j.schedule));
    if (tr(j.path_timezone) && tr(j.path_timezone) !== 'UTC') w(4, 'path_timezone', tr(j.path_timezone));
    const s = j.source; L.push('', '    source:');
    w(6, 'type', s.type); w(6, 'path', tr(s.path));
    if (tr(s.file_pattern)) w(6, 'file_pattern', tr(s.file_pattern));
    if (s.type === 's3' && tr(s.bucket) && !s.bucket_in_conn) w(6, 'bucket', tr(s.bucket));
    if (s.type === 's3' && s.recursive) w(6, 'recursive', true);
    if (tr(s.config_ref)) w(6, 'config_ref', tr(s.config_ref));
    if (s.post_transfer_action !== 'none') w(6, 'post_transfer_action', s.post_transfer_action);
    if (s.post_transfer_action === 'move' && tr(s.move_to)) w(6, 'move_to', tr(s.move_to));
    const tf = tfOut(s.time_filter); if (tf) block(6, 'time_filter', tf);
    const sc = connOut(s.type, s.connection, s.bucket_in_conn ? tr(s.bucket) : ''); if (sc) block(6, 'connection', sc);
    const d = j.destination; L.push('', '    destination:');
    w(6, 'type', d.type); w(6, 'path', tr(d.path));
    if (d.type === 's3' && tr(d.bucket) && !d.bucket_in_conn) w(6, 'bucket', tr(d.bucket));
    if (tr(d.config_ref)) w(6, 'config_ref', tr(d.config_ref));
    if (SCRIPT_DESTS.includes(d.type) && tr(d.post_upload_script)) w(6, 'post_upload_script', tr(d.post_upload_script));
    const dc = connOut(d.type, d.connection, d.bucket_in_conn ? tr(d.bucket) : ''); if (dc) block(6, 'connection', dc);
    const p = j.processing; L.push('', '    processing:'); w(6, 'enabled', !!p.enabled);
    const steps = p.steps.map(x => x === 'bash_script' ? (tr(p.script) ? `bash_script:${tr(p.script)}` : null) : x).filter(Boolean);
    if (steps.length) { L.push('      steps:'); steps.forEach(x => L.push(`        - ${yv(x)}`)); }
    const b = j.backup; L.push('', '    backup:'); w(6, 'enabled', !!b.enabled);
    if (tr(b.location)) w(6, 'location', tr(b.location));
    if (parseInt(b.retention_days, 10) > 0) w(6, 'retention_days', parseInt(b.retention_days, 10));
    L.push('', '    verification:'); w(6, 'method', j.verification.method);
    const n = j.notifications;
    const to = n.email.to.split(',').map(x => x.trim()).filter(Boolean);
    const slackUsed = n.slack.enabled || tr(n.slack.channel) || tr(n.slack.url);
    const emailUsed = n.email.enabled || to.length || tr(n.email.subject) || tr(n.email.url);
    if (slackUsed || emailUsed) {
      L.push('', '    notifications:'); L.push(`      notify_on: ${JSON.stringify(n.notify_on)}`);
      if (slackUsed) { L.push('      slack:'); w(8, 'enabled', !!n.slack.enabled); if (tr(n.slack.channel)) w(8, 'channel', tr(n.slack.channel)); if (tr(n.slack.url)) w(8, 'url', tr(n.slack.url)); }
      if (emailUsed) { L.push('      email:'); w(8, 'enabled', !!n.email.enabled); L.push(`        to: ${JSON.stringify(to)}`); if (tr(n.email.subject)) w(8, 'subject', tr(n.email.subject)); if (tr(n.email.url)) w(8, 'url', tr(n.email.url)); }
    }
    L.push('');
  });
  return L.join('\n') + '\n';
}

async function loadConfig() {
  S.cfg.loading = true; S.cfg.error = ''; if (S.route === 'config') renderPage();
  try {
    const d = await api('/jobs');
    S.meta = { jobs: d.jobs || [], loaded: true, error: '' };
    S.jobs = (d.jobs || []).map(normJob); S.saved = clone(S.jobs);
    S.dirty = false; S.errors = {}; S.cfg.saveError = ''; S.cfg.loaded = true;
    if (S.open.size === 0 && S.jobs.length === 1) S.open.add(S.jobs[0].job_id + '#0');
  } catch (e) { if (e.status === 401) return; S.cfg.error = e.message; }
  S.cfg.loading = false; paintCounts();
  if (S.route === 'config') renderPage();
}
const savedEnabled = id => S.saved.some(j => j.job_id === id && j.enabled);
function viewConfig() {
  const ro = !canEdit(), nErr = Object.keys(S.errors).length;
  const enabled = S.jobs.filter(j => j.enabled).length;
  const head = `<div class="page-head"><div><h1 class="t-page">Configuration</h1><p class="t-body2" style="margin:4px 0 0">${S.cfg.loaded ? `${plural(S.jobs.length, 'job')} · ${enabled} enabled · ` : ''}the scheduler reloads on save</p></div>
    ${ro ? '' : `<div class="btn-group"><button class="btn btn-secondary" id="add-job" ${S.cfg.loaded ? '' : 'disabled'}>${I('plus')}Add job</button><button class="btn btn-primary" id="save-all" ${S.dirty ? '' : 'disabled'}>${I('save')}Save &amp; reload</button></div>`}</div>
    ${ro ? `<div class="alert alert-info" role="note">${I('lock')}<div><strong>Read-only access.</strong> You can review job settings; secrets are hidden. Ask an admin to make changes.</div></div>` : ''}
    ${nErr ? `<div class="alert alert-danger" role="alert">${I('alert')}<div><strong>Fix ${plural(nErr, 'issue')} before saving.</strong> Fields with errors are marked below.</div></div>` : ''}
    ${S.cfg.saveError ? `<div class="alert alert-danger" role="alert">${I('alert')}<div><strong>The agent rejected the configuration.</strong> ${h(S.cfg.saveError)} Nothing changed on the agent.</div></div>` : ''}`;
  if (S.cfg.loading && !S.cfg.loaded) return head + `<div class="stack" style="gap:16px" aria-busy="true">${Array.from({ length: 3 }, () => `<div class="card job"><div class="job-head"><div class="skel" style="height:20px;width:200px"></div><div class="skel" style="height:24px;width:80px"></div><div class="skel" style="height:16px;width:160px"></div></div></div>`).join('')}</div><span class="sr-only" role="status">Loading jobs</span>`;
  if (S.cfg.error) return head + `<div class="card">${stateBlock('error', 'Couldn’t read the job configuration', `The agent API at <span class="code-inline">/jobs</span> answered: ${h(S.cfg.error)}`, retryBtn())}</div>`;
  if (!S.jobs.length) return head + `<div class="card">${stateBlock('empty', 'No jobs configured', 'A job watches a source path on a schedule and moves matching files to a destination.', ro ? '' : `<button class="btn btn-primary" id="add-job2">${I('plus')}Add your first job</button>`)}</div>${S.dirty ? savebar() : ''}`;
  return head + `<div class="stack" style="gap:16px" id="jobs">${S.jobs.map((j, i) => viewJob(j, i)).join('')}</div>${S.dirty ? savebar() : ''}`;
}
const savebar = () => `<div class="savebar" role="region" aria-label="Unsaved changes">${I('info')}<span>You have unsaved changes. The agent keeps running the saved config until you save &amp; reload.</span><span class="spacer"></span><button class="btn btn-secondary" id="discard">Discard</button><button class="btn btn-primary" id="save-bar">${I('save')}Save &amp; reload</button></div>`;
const isOpen = i => S.open.has(S.jobs[i].job_id + '#' + i);
function viewJob(j, i) {
  const open = isOpen(i), ro = !canEdit(), name = j.job_id || 'untitled_job';
  const runnable = j.enabled && savedEnabled(j.job_id);
  // Pause/Resume acts on the saved config, so it follows the saved state and waits for unsaved edits
  const saved = S.saved.find(x => x.job_id === j.job_id), live = saved ? saved.enabled : j.enabled;
  const pauseWhy = ro ? ' (admins only)' : !saved ? ': save the job first' : S.dirty ? ': save or discard your changes first' : '';
  const pauseBtn = `<button class="btn btn-ghost btn-icon" data-act="${live ? 'pause' : 'resume'}" data-i="${i}" aria-label="${live ? 'Pause' : 'Resume'} ${h(name)}" title="${live ? 'Pause schedule' : 'Resume schedule'}${pauseWhy}" ${pauseWhy ? 'disabled' : ''}>${I(live ? 'pausec' : 'playc')}</button>`;
  return `<article class="card job" data-i="${i}">
  <div class="job-head">
    <div class="grow" data-toggle="${i}">
      <span class="job-name">${h(name)}</span>
      ${j.enabled ? badge('b-success', 'Enabled') : badge('b-neutral', 'Disabled')}
      <span class="job-meta"><span>${I('clock')}<span class="mono">${h(j.schedule)}</span> · ${cronText(j.schedule)}</span>
      ${route2(j.source.type, j.destination.type)}</span>
    </div>
    <div class="btn-group" style="flex-wrap:nowrap">
      <button class="btn btn-ghost btn-icon" data-act="run" data-i="${i}" aria-label="Run ${h(name)} now" title="${ro ? 'Run now (admins only)' : runnable ? 'Run now' : 'Run now: enable and save the job first'}" ${ro || !runnable ? 'disabled' : ''}>${I('play')}</button>
      ${pauseBtn}
      ${ro ? '' : `<button class="btn btn-ghost btn-icon" data-act="dup" data-i="${i}" aria-label="Duplicate ${h(name)}" title="Duplicate">${I('copy')}</button>
      <button class="btn btn-ghost btn-icon" data-act="del" data-i="${i}" aria-label="Delete ${h(name)}" title="Delete" style="color:var(--ff-danger)">${I('trash')}</button>`}
      <button class="btn btn-ghost btn-icon" data-toggle="${i}" aria-expanded="${open}" aria-controls="jb-${i}" aria-label="${open ? 'Collapse' : 'Expand'} ${h(name)}" title="${open ? 'Collapse' : 'Expand'}">${I('chevron', 'chev')}</button>
    </div>
  </div>
  ${open ? `<div class="job-body" id="jb-${i}">${viewJobBody(j, i)}</div>` : ''}
  </article>`;
}
function viewJobBody(j, i) {
  const ro = !canEdit(); const E = S.errors;
  const id = k => `j${i}-${fid(k)}`;
  const errAttr = k => E[`${i}:${k}`] ? `aria-invalid="true" aria-describedby="${id(k)}-err"` : '';
  const inp = (k, { mono = false, type = 'text', ph = '', dis = false, list = '', step = '' } = {}) => {
    const pw = type === 'password';
    return `<input class="input${mono ? ' mono' : ''}" id="${id(k)}" type="${pw && S.showPw[i + k] ? 'text' : type}" data-k="${k}" value="${h(get(j, k))}" placeholder="${h(ph)}" ${list ? `list="${list}"` : ''} ${step ? `step="${step}"` : ''} ${pw ? 'autocomplete="new-password"' : 'autocomplete="off" spellcheck="false"'} ${ro || dis ? 'disabled' : ''} ${errAttr(k)}>`;
  };
  const F = (label, k, o = {}, fo = {}) => field(label, inp(k, o), { ...fo, id: id(k), err: E[`${i}:${k}`] });
  const sel = (k, opts, dis = false) => `<select class="select" id="${id(k)}" data-k="${k}" ${ro || dis ? 'disabled' : ''} ${errAttr(k)}>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${h(v)}"${String(get(j, k)) === String(v) ? ' selected' : ''}>${h(t)}</option>`; }).join('')}</select>`;
  const SF = (label, k, opts, fo = {}, dis = false) => field(label, sel(k, opts, dis), { ...fo, id: id(k), err: E[`${i}:${k}`] });
  const TZF = (label, k, fo = {}, dis = false) => field(label, `<select class="select" id="${id(k)}" data-k="${k}" ${ro || dis ? 'disabled' : ''} ${errAttr(k)}>${tzOptions(get(j, k))}</select>`, { ...fo, id: id(k), err: E[`${i}:${k}`] });
  const swk = (k, label, lbl, cls = 'c-3') => `<div class="field ${cls}"><span class="label">${label}</span>${sw(id(k), get(j, k), lbl, `data-k="${k}" ${ro ? 'disabled' : ''}`)}</div>`;
  const pw = (k, label, cls = 'c-3', dis = false) => field(label, `<div class="input-wrap has-action">${inp(k, { type: 'password', dis })}<button type="button" class="btn btn-ghost btn-icon input-action" data-pw="${i + k}" aria-label="${S.showPw[i + k] ? 'Hide' : 'Show'} ${label.toLowerCase()}" title="${S.showPw[i + k] ? 'Hide' : 'Show'} ${label.toLowerCase()}" ${ro ? 'disabled' : ''}>${I(S.showPw[i + k] ? 'eyeoff' : 'eye')}</button></div>`, { id: id(k), cls, err: E[`${i}:${k}`] });
  const panel = (ic, title, sub, body) => `<section class="panel"><div class="panel-head"><div class="pi">${I(ic)}</div><div><h3 class="t-card">${title}</h3><p class="t-meta">${sub}</p></div></div><div class="grid">${body}</div></section>`;
  const dateHelp = 'Dates: <code>%Y-%m-%d</code> = today in the job’s path timezone';
  const typeOpts = TYPES.map(t => [t, T(t)]);

  const conn = side => {
    const c = j[side], t = c.type, p = `${side}.connection.`;
    const extra = Object.keys(c.connection.extra);
    const kept = extra.length ? `<div class="field c-12"><p class="help">Also kept from the YAML: ${extra.map(k => `<code>${h(k)}</code>`).join(' ')}</p></div>` : '';
    if (CONN_PORTS[t]) return F('Host', p + 'host', { mono: true, ph: 'files.example.com' }, { cls: 'c-4' })
      + F('Port', p + 'port', { type: 'number', ph: String(CONN_PORTS[t]) }, { cls: 'c-2' })
      + F('Username', p + 'username', {}, { cls: 'c-3', opt: t === 'ftp', help: t === 'ftp' ? 'Blank = anonymous' : '' })
      + pw(p + 'password', 'Password')
      + (t === 'ftp' ? SF('Encryption', p + 'tls', [['false', 'None (plain FTP)'], ['true', 'FTPS (explicit TLS)']], { cls: 'c-4' }) : '')
      + kept;
    if (t === 's3') return F('Bucket', `${side}.bucket`, { mono: true, ph: 'my-bucket' }, { cls: 'c-4', help: 'Or start the path with <code>s3://bucket/</code>' })
      + F('Region', p + 'region', { ph: 'From .env if blank' }, { cls: 'c-2', opt: true })
      + F('Access key', p + 'access_key', { mono: true, ph: 'From .env / IAM if blank' }, { cls: 'c-3', opt: true })
      + pw(p + 'secret_key', 'Secret key')
      + F('Endpoint URL', p + 'endpoint_url', { mono: true, ph: 'https://minio.example.com' }, { cls: 'c-6', opt: true, help: 'For S3-compatible storage such as MinIO' })
      + (side === 'source' ? swk('source.recursive', 'Include subfolders', 'List files in folders below the path', 'c-6') : '') + kept;
    return kept;
  };
  const s = j.source, tf = s.time_filter, range = tf.mode === 'range', tfOff = !tf.enabled;
  const P = j.processing, N = j.notifications, D = j.destination;
  const tfBody = `<div class="subpanel c-12"><div class="grid">
      <div class="field c-12"><span class="label">Time filter</span>${sw(id('source.time_filter.enabled'), tf.enabled, tf.enabled ? 'Only pick up files whose timestamp is in the window' : 'Off — every matching file is picked up', `data-k="source.time_filter.enabled" ${ro ? 'disabled' : ''}`)}</div>
      ${SF('Filter mode', 'source.time_filter.mode', TF_MODES, { cls: 'c-4' }, tfOff)}
      ${range
        ? F('Start', 'source.time_filter.start', { type: 'datetime-local', step: '1', dis: tfOff }, { cls: 'c-4' }) + F('End', 'source.time_filter.end', { type: 'datetime-local', step: '1', dis: tfOff }, { cls: 'c-4' })
        : F('Time value', 'source.time_filter.value', { type: 'number', ph: 'e.g. 30', dis: tfOff }, { cls: 'c-4' }) + SF('Time unit', 'source.time_filter.unit', TF_UNITS, { cls: 'c-4' }, tfOff)}
      ${TZF('Timezone', 'source.time_filter.timezone', { cls: 'c-4', help: 'Start and end are read in this timezone' }, tfOff)}
      ${SF('Compare using', 'source.time_filter.timestamp', TF_STAMP, { cls: 'c-8', help: 'SFTP, most FTP servers and Linux only expose last-modified time' }, tfOff)}
    </div></div>`;

  return [
    panel('sliders', 'General', 'Identity, schedule and state',
      F('Job ID', 'job_id', { mono: true }, { cls: 'c-3', help: 'Letters, numbers, dot, dash, underscore' })
      + F('Cron schedule', 'schedule', { mono: true, ph: '*/5 * * * *' }, { cls: 'c-3', help: cronValid(j.schedule) ? cronText(j.schedule) : 'Five fields: min hour day month weekday' })
      + TZF('Path timezone', 'path_timezone', { cls: 'c-3', help: 'Which day <code>%Y-%m-%d</code> means' })
      + swk('enabled', 'Status', 'Enabled')),
    panel('folder', 'Source', 'Where files are picked up',
      SF('Type', 'source.type', typeOpts, { cls: 'c-3' })
      + F('Path', 'source.path', { mono: true, ph: s.type === 's3' ? 'exports/%Y-%m-%d/' : '/data/outbox/%Y-%m-%d' }, { cls: 'c-5', help: s.type === 's3' ? 'Key prefix (folder) in the bucket · ' + dateHelp : dateHelp })
      + F('File pattern', 'source.file_pattern', { mono: true, ph: '*.csv' }, { cls: 'c-4', opt: true, help: 'Glob <code>*.csv</code> · Regex <code>re:^report_\\d+\\.log$</code>' })
      + conn('source')
      + F('Config ref', 'source.config_ref', { ph: 'e.g. sftp_prod' }, { cls: 'c-4', opt: true })
      + SF('After transfer', 'source.post_transfer_action', AFTER, { cls: 'c-4', help: 'Applied only after upload and verification' })
      + F('Move to', 'source.move_to', { mono: true, ph: '/outgoing/sent', dis: s.post_transfer_action !== 'move' }, { cls: 'c-4', help: 'Folder on the source; created if missing' })
      + tfBody),
    panel('server', 'Destination', 'Where files are delivered',
      SF('Type', 'destination.type', typeOpts, { cls: 'c-3' })
      + F('Path', 'destination.path', { mono: true, ph: D.type === 's3' ? 'incoming/%Y/%m' : '/data/inbox/%Y-%m-%d' }, { cls: 'c-5', help: dateHelp })
      + F('Config ref', 'destination.config_ref', { ph: 'e.g. sftp_prod' }, { cls: 'c-4', opt: true })
      + conn('destination')
      + F('Run script after upload', 'destination.post_upload_script', { mono: true, ph: '/home/user/scripts/unzip_archive.sh', dis: !SCRIPT_DESTS.includes(D.type) }, { cls: 'c-12', opt: true, help: SCRIPT_DESTS.includes(D.type) ? 'Runs on the destination server after verification · <code>$1</code> = uploaded file' : 'Available for SFTP, SCP and LOCAL destinations' })),
    panel('cpu', 'Processing', 'Transform files before upload',
      `<div class="field c-12"><span class="label">Pipeline</span>${sw(id('processing.enabled'), P.enabled, P.enabled ? 'Enabled' : 'Disabled — files are sent as-is', `data-k="processing.enabled" ${ro ? 'disabled' : ''}`)}</div>
      <div class="field c-12"><span class="label" id="${id('steps')}-l">Steps <span class="opt">click to add or remove · runs in order</span></span>
      <div class="btn-group" role="group" aria-labelledby="${id('steps')}-l">${STEPS.map(([v, l, dsc]) => { const n = P.steps.indexOf(v); return `<button type="button" class="chip" aria-pressed="${n >= 0}" data-step="${v}" data-i="${i}" title="${h(dsc)}" ${!P.enabled || ro ? 'disabled' : ''}>${n >= 0 ? `<span class="order">${n + 1}</span>` : ''}${h(l)}</button>`; }).join('')}</div>
      <p class="help">${P.steps.length ? 'Order: ' + P.steps.map((x, n) => `${n + 1}. ${h(STEP_LABEL[x] || x)}`).join(' → ') : 'No steps — the file is sent as-is'}</p></div>
      ${P.steps.includes('bash_script') ? F('Script path', 'processing.script', { mono: true, ph: '/opt/fileflow/scripts/fix_header.sh', dis: !P.enabled }, { cls: 'c-12', help: 'Absolute path <strong>on the FileFlow server</strong> · <code>$1</code> = file · print a new path to stdout to chain · for a script on the destination use <em>Run script after upload</em>' }) : ''}`),
    panel('archive', 'Backup', 'Keep a local copy of every transferred file',
      swk('backup.enabled', 'Backup', 'Enabled')
      + F('Location', 'backup.location', { mono: true, ph: 'backups/local', dis: !j.backup.enabled }, { cls: 'c-6' })
      + F('Retention (days)', 'backup.retention_days', { type: 'number', ph: '7', dis: !j.backup.enabled }, { cls: 'c-3', opt: true })),
    panel('shieldc', 'Verification', 'Confirm each upload landed intact',
      SF('Method', 'verification.method', VERIFY, { cls: 'c-4', help: 'Checksum match is the strictest and the slowest' })),
    panel('bell', 'Notifications', 'One alert per run, with counts and any failed files',
      `<div class="field c-12"><span class="label" id="${id('notify_on')}-l">Notify on</span><div class="btn-group" role="group" aria-labelledby="${id('notify_on')}-l" style="gap:24px">${ALERTS.map(([v, t]) => `<label class="check"><input type="checkbox" data-notify="${v}" data-i="${i}" ${N.notify_on.includes(v) ? 'checked' : ''} ${ro ? 'disabled' : ''}>${t}</label>`).join('')}</div>
      ${E[`${i}:notifications.notify_on`] ? `<p class="err-text">${I('alert')}${h(E[`${i}:notifications.notify_on`])}</p>` : ''}</div>`
      + swk('notifications.slack.enabled', 'Slack', 'Enabled')
      + F('Channel', 'notifications.slack.channel', { ph: 'important-alert', dis: !N.slack.enabled }, { cls: 'c-4' })
      + F('Slack alert URL', 'notifications.slack.url', { mono: true, ph: 'http://localhost:5005/alert', dis: !N.slack.enabled }, { cls: 'c-5', opt: true, help: 'Blank = server default' })
      + swk('notifications.email.enabled', 'Email', 'Enabled')
      + F('Recipients', 'notifications.email.to', { ph: 'ops, sde.team', dis: !N.email.enabled }, { cls: 'c-3', help: 'Comma-separated' })
      + F('Subject', 'notifications.email.subject', { ph: '[FileFlow] {job_id}: {status}', dis: !N.email.enabled }, { cls: 'c-3', opt: true, help: '<code>{job_id}</code> <code>{status}</code>' })
      + F('Email alert URL', 'notifications.email.url', { mono: true, ph: 'http://localhost:5006/alert/email', dis: !N.email.enabled }, { cls: 'c-3', opt: true, help: 'Blank = server default' })),
  ].join('');
}
function validateJobs() {
  const E = {}, seen = {};
  S.jobs.forEach((j, i) => {
    const e = (k, m) => { if (!E[`${i}:${k}`]) E[`${i}:${k}`] = m; };
    const idv = tr(j.job_id);
    if (!idv) e('job_id', 'Job ID is required');
    else if (!/^[A-Za-z0-9_.-]+$/.test(idv)) e('job_id', 'Use letters, numbers, dot, dash or underscore');
    else if (seen[idv] !== undefined) e('job_id', 'Another job already uses this ID');
    seen[idv] = i;
    if (!cronValid(j.schedule)) e('schedule', 'Needs 5 fields, e.g. */5 * * * *');
    if (!tzValid(j.path_timezone)) e('path_timezone', 'Not a timezone, e.g. UTC or Asia/Dhaka');
    ['source', 'destination'].forEach(side => {
      const c = j[side], label = side === 'source' ? 'Source' : 'Destination';
      if (!tr(c.path) && c.type !== 's3') e(`${side}.path`, `${label} path is required`);
      if (CONN_PORTS[c.type] && !tr(c.config_ref)) {
        if (!tr(c.connection.host)) e(`${side}.connection.host`, `Host is required for ${T(c.type)}`);
        const port = c.connection.port; if (port !== '' && port != null && !(parseInt(port, 10) >= 1 && parseInt(port, 10) <= 65535)) e(`${side}.connection.port`, '1–65535');
      }
      if (c.type === 's3' && !tr(c.bucket) && !tr(c.config_ref) && !/^s3:\/\//i.test(tr(c.path))) e(`${side}.bucket`, 'Set a bucket, or use an s3://bucket/… path');
    });
    if (j.source.post_transfer_action === 'move' && !tr(j.source.move_to)) e('source.move_to', 'Set the folder to move sent files to');
    const tf = j.source.time_filter;
    if (tf.enabled) {
      if (!tzValid(tf.timezone)) e('source.time_filter.timezone', 'Not a timezone, e.g. UTC or Asia/Dhaka');
      if (tf.mode === 'range') {
        if (!tf.start) e('source.time_filter.start', 'Set a start date and time');
        if (!tf.end) e('source.time_filter.end', 'Set an end date and time');
        const nz = v => v.length === 16 ? v + ':00' : v;
        if (tf.start && tf.end && nz(tf.start) > nz(tf.end)) e('source.time_filter.end', 'End must be after start');
      } else if (!(Number(tf.value) > 0)) e('source.time_filter.value', 'A number greater than 0');
    }
    if (j.processing.steps.includes('bash_script') && !tr(j.processing.script)) e('processing.script', 'Enter the script path, or remove Custom script');
    const rd = j.backup.retention_days; if (rd !== '' && rd != null && !(Number.isInteger(Number(rd)) && Number(rd) >= 1)) e('backup.retention_days', 'Whole days, 1 or more');
    if (j.backup.enabled && !tr(j.backup.location)) e('backup.location', 'Set where backups are written');
    const n = j.notifications;
    if (n.email.enabled && !n.email.to.split(',').some(x => x.trim())) e('notifications.email.to', 'Add a recipient, or switch email off');
    if ((n.slack.enabled || n.email.enabled) && !n.notify_on.length) e('notifications.notify_on', 'Tick at least one outcome, or switch alerts off');
  });
  S.errors = E;
  Object.keys(E).forEach(k => { const i = +k.split(':')[0]; S.open.add(S.jobs[i].job_id + '#' + i); });
  return !Object.keys(E).length;
}
function markDirty() {
  if (S.dirty) return;
  S.dirty = true; S.cfg.saveError = ''; paintCounts();
  const b = $('#save-all'); if (b) b.disabled = false;
  if (!$('.savebar')) $('#page').insertAdjacentHTML('beforeend', savebar());
  // Pause/Resume reload from the saved file, which would drop these edits
  $$('[data-act="pause"],[data-act="resume"]').forEach(p => { if (!p.disabled) { p.disabled = true; p.title += ': save or discard your changes first'; } });
}
function rerenderJob(i) { const el = $(`.job[data-i="${i}"]`); if (el) el.outerHTML = viewJob(S.jobs[i], i); }
function refocus(sel, pos) { const n = $(sel); if (!n) return; n.focus(); if (pos != null && n.setSelectionRange && /^(text|search|url|password)$/.test(n.type)) { try { n.setSelectionRange(pos, pos); } catch { /* not selectable */ } } }
/** Keep open-state keys pointing at the same cards after jobs are inserted or removed. */
function reindexOpen(oldKeyAt) { const next = new Set(); S.jobs.forEach((j, i) => { const old = oldKeyAt(i); if (old != null && S.open.has(old)) next.add(j.job_id + '#' + i); }); S.open = next; }

function bindConfig() {
  const pg = $('#page');
  pg.addEventListener('input', e => {
    const t = e.target; const card = t.closest('.job[data-i]'); if (!t.dataset.k || !card) return;
    const i = +card.dataset.i, k = t.dataset.k, job = S.jobs[i];
    const wasOpen = isOpen(i), oldKey = job.job_id + '#' + i;
    let v = t.type === 'checkbox' ? t.checked : t.value;
    if (k.endsWith('.tls')) v = v === 'true';
    set(job, k, v);
    if (k === 'job_id') { if (wasOpen) { S.open.delete(oldKey); S.open.add(job.job_id + '#' + i); } const nm = $('.job-name', card); if (nm) nm.textContent = v || 'untitled_job'; }
    if (k.endsWith('.type') && t.tagName === 'SELECT') {   // swap to the new type's default port unless a custom one is set
      const c = job[k.split('.')[0]].connection, defaults = Object.values(CONN_PORTS).map(String);
      if (CONN_PORTS[v] && (c.port === '' || defaults.includes(String(c.port)))) c.port = CONN_PORTS[v];
    }
    if (S.errors[`${i}:${k}`]) { delete S.errors[`${i}:${k}`]; t.removeAttribute('aria-invalid'); t.removeAttribute('aria-describedby'); t.closest('.field')?.querySelector('.err-text')?.remove(); }
    markDirty();
    const structural = t.tagName === 'SELECT' || t.type === 'checkbox' || (k === 'schedule' && cronValid(v));
    if (structural) { const keep = '#' + t.id, pos = t.selectionStart; rerenderJob(i); refocus(keep, pos); }
  });
  pg.addEventListener('change', e => {
    const t = e.target; if (t.dataset.notify === undefined) return;
    const n = S.jobs[+t.dataset.i].notifications;
    n.notify_on = t.checked ? ALERTS.map(a => a[0]).filter(x => x === t.dataset.notify || n.notify_on.includes(x)) : n.notify_on.filter(x => x !== t.dataset.notify);
    delete S.errors[`${t.dataset.i}:notifications.notify_on`]; markDirty();
  });
  pg.addEventListener('click', async e => {
    const tg = e.target.closest('[data-toggle]');
    if (tg) { const i = +tg.dataset.toggle, key = S.jobs[i].job_id + '#' + i; S.open.has(key) ? S.open.delete(key) : S.open.add(key); rerenderJob(i); $(`.job[data-i="${i}"] button[data-toggle]`)?.focus(); return; }
    const st = e.target.closest('[data-step]');
    if (st) { const i = +st.dataset.i, p = S.jobs[i].processing, v = st.dataset.step; p.steps = p.steps.includes(v) ? p.steps.filter(x => x !== v) : [...p.steps, v]; markDirty(); rerenderJob(i); $(`.job[data-i="${i}"] [data-step="${v}"]`)?.focus(); return; }
    const pw = e.target.closest('[data-pw]');
    if (pw) { S.showPw[pw.dataset.pw] = !S.showPw[pw.dataset.pw]; const i = +pw.closest('.job').dataset.i; rerenderJob(i); $(`.job[data-i="${i}"] [data-pw="${CSS.escape(pw.dataset.pw)}"]`)?.focus(); return; }
    const a = e.target.closest('[data-act]');
    if (a) {
      const i = +a.dataset.i, j = S.jobs[i];
      if (a.dataset.act === 'run') {
        btnLoading(a, '');
        try { await api(`/api/jobs/${encodeURIComponent(j.job_id)}/run`, { method: 'POST' }); toast(`<strong>${h(j.job_id)}</strong> is queued to run now`, 'ok', `<a class="btn btn-ghost" href="#/logs?job=${encodeURIComponent(j.job_id)}">View logs</a>`); }
        catch (err) { if (err.status !== 401) toast(h(err.message), 'bad'); }
        btnReset(a); return;
      }
      if (a.dataset.act === 'pause' || a.dataset.act === 'resume') {
        const pause = a.dataset.act === 'pause', id = j.job_id;
        if (S.dirty) { toast('Save or discard your changes first', 'bad'); return; }
        btnLoading(a, '');
        try {
          await api(`/api/jobs/${encodeURIComponent(id)}/${a.dataset.act}`, { method: 'POST' });
          await loadConfig();
          toast(pause ? `<strong>${h(id)}</strong> paused. It won’t run until you resume it.` : `<strong>${h(id)}</strong> resumed. It runs on its schedule again.`);
          $(`.job[data-i="${i}"] [data-act="${pause ? 'resume' : 'pause'}"]`)?.focus();
        } catch (err) { if (err.status !== 401) { toast(h(err.message), 'bad'); btnReset(a); } }
        return;
      }
      if (a.dataset.act === 'dup') {
        const c = clone(j); const base = j.job_id || 'job'; let n = base + '_copy', k = 2; while (S.jobs.some(x => x.job_id === n)) n = base + '_copy' + k++;
        c.job_id = n; c.enabled = false;
        const keys = S.jobs.map((x, idx) => x.job_id + '#' + idx);
        S.jobs.splice(i + 1, 0, c); reindexOpen(idx => idx <= i ? keys[idx] : idx === i + 1 ? null : keys[idx - 1]); S.open.add(n + '#' + (i + 1));
        S.errors = {}; markDirty(); renderPage(); $(`#j${i + 1}-job_id`)?.select();
        toast(`Duplicated as <strong>${h(n)}</strong> (disabled). Rename it, adjust, then save.`); return;
      }
      if (a.dataset.act === 'del') {
        if (!await confirmModal({ title: `Delete ${h(j.job_id || 'this job')}?`, body: 'The job is removed from the config when you save &amp; reload. Its logs and transfer history stay.', confirm: 'Delete job' })) return;
        const keys = S.jobs.map((x, idx) => x.job_id + '#' + idx);
        S.jobs.splice(i, 1); reindexOpen(idx => keys[idx < i ? idx : idx + 1]);
        S.errors = {}; markDirty(); renderPage(); toast(`Deleted <strong>${h(j.job_id)}</strong> · save to apply`); return;
      }
    }
    if (e.target.closest('#add-job,#add-job2')) {
      let n = 'new_job', k = 2; while (S.jobs.some(x => x.job_id === n)) n = 'new_job_' + k++;
      S.jobs.push(newJob(n)); const idx = S.jobs.length - 1; S.open.add(n + '#' + idx);
      markDirty(); renderPage();
      $(`.job[data-i="${idx}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); $(`#j${idx}-job_id`)?.focus(); return;
    }
    if (e.target.closest('#discard')) {
      if (!await confirmModal({ title: 'Discard unsaved changes?', body: 'All edits since the last save will be lost.', confirm: 'Discard changes' })) return;
      S.jobs = clone(S.saved); S.dirty = false; S.errors = {}; S.cfg.saveError = ''; paintCounts(); renderPage(); return;
    }
    const sv = e.target.closest('#save-all,#save-bar');
    if (sv) {
      S.cfg.saveError = '';
      if (!S.jobs.length) { S.cfg.saveError = 'Keep at least one job: the agent refuses an empty configuration.'; renderPage(); return; }
      if (!validateJobs()) { renderPage(); $('[aria-invalid=true]')?.focus(); return; }
      btnLoading(sv, 'Saving…');
      try {
        const r = await api('/api/config', { method: 'POST', body: { content: jobsToYaml(S.jobs) } });
        S.dirty = false; await loadConfig();
        toast(h(r.message || 'Configuration saved and applied'));
      } catch (err) {
        if (err.status === 401) return;
        S.cfg.saveError = err.message; renderPage(); window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (e.target.closest('[data-retry]')) loadConfig();
  });
}

/* ======================= SYSTEM LOGS (job-wise) ======================= */
const LINE_RE = /^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d),(\d{3}) - (\S+) - ([A-Z]+) - (.*)$/;
const LEVEL_OF = { CRITICAL: 'ERROR', FATAL: 'ERROR', WARN: 'WARNING' };
const JOB_SCOPED = /^fileflow_agent\.(services\.(?!user_service)|connectors\.|processing\.|utils\.)/;
const RANGES = [['15m', 'Last 15 minutes', 15 * MIN], ['1h', 'Last hour', HR], ['6h', 'Last 6 hours', 6 * HR], ['24h', 'Last 24 hours', DAY], ['7d', 'Last 7 days', 7 * DAY], ['all', 'All loaded lines', 0], ['custom', 'Custom range…', 0]];
const LOAD_STEPS = [5000, 20000];   // lines read from the end of the log file; 20,000 is the API's cap

function parseLog(lines) {
  const out = [];
  for (const raw of lines) {
    const line = raw.replace(/\r?\n$/, ''); const m = LINE_RE.exec(line);
    if (m) {
      const [, d, ms, logger, lvl, msg] = m;
      out.push({ id: out.length, ts: `${d},${ms}`, t: parseWall(d, ms), level: LEVEL_OF[lvl] || (LV.includes(lvl) ? lvl : 'INFO'), logger, msg, raw: line, job: null, run: null });
    } else if (out.length && line.trim()) { const last = out[out.length - 1]; last.msg += '\n' + line; last.raw += '\n' + line; } // traceback lines
  }
  return out;
}
/** Attach each line to a job and a run. A run starts at "Starting execution for job: X" and ends at
 *  "Job X finished", "No files found for job: X" or "Job execution failed for X". Lines without a job
 *  ID join the only open run (or the run that just closed) when they come from a job-scoped logger. */
function attribute(entries, ids) {
  const known = [...new Set(ids)].filter(Boolean).sort((a, b) => b.length - a.length);
  const idRe = known.length ? new RegExp(`(?:^|[^A-Za-z0-9_.-])(${known.map(reEsc).join('|')})(?![A-Za-z0-9_-])`) : null;
  const runs = new Map(), open = new Map(); let lastClosed = null;
  const close = (run, status) => { run.status = status; open.delete(run.job); lastClosed = run; };
  for (const e of entries) {
    let job = null, run = null;
    const st = /Starting execution for job: (\S+)/.exec(e.msg);
    if (st) {
      job = st[1]; const prev = open.get(job); if (prev && prev.status === 'running') prev.status = 'failed';
      run = { id: `${job}@${e.ts}`, job, t: e.t, ts: e.ts, end: e.t, status: 'running', lines: 0, e: 0, w: 0, ok: 0, dup: 0, fail: 0 };
      runs.set(run.id, run); open.set(job, run);
    } else {
      const mm = idRe && idRe.exec(e.msg);
      if (mm) { job = mm[1]; run = open.get(job) || (lastClosed && lastClosed.job === job && e.t - lastClosed.end <= 5000 ? lastClosed : null); }
      else if (JOB_SCOPED.test(e.logger)) {
        if (open.size === 1) run = [...open.values()][0];
        else if (!open.size && lastClosed && e.t - lastClosed.end <= 5000) run = lastClosed;
        if (run) job = run.job;
      }
    }
    e.job = job; e.run = run ? run.id : null;
    if (!run) continue;
    run.lines++; run.end = e.t; if (e.level === 'ERROR') run.e++; if (e.level === 'WARNING') run.w++;
    let f;
    if ((f = /^Job (\S+) finished: .*?transferred (\d+), skipped (\d+), failed (\d+)/.exec(e.msg))) {
      run.ok = +f[2]; run.dup = +f[3]; run.fail = +f[4];
      close(run, run.fail ? 'failed' : run.w || run.e ? 'warning' : run.ok ? 'success' : 'skipped');
    } else if (/No files found for job: /.test(e.msg)) close(run, 'nofiles');
    else if (/Job execution failed for /.test(e.msg)) close(run, 'failed');
    else if (run.status !== 'running' && e.level === 'ERROR' && run.status !== 'failed') run.status = 'warning';
  }
  return runs;
}
async function loadLogs(silent = false) {
  const L = S.lg;
  if (!silent) { L.loading = true; if (S.route === 'logs' && !L.loaded) paintRegion('#lg-results', viewLogResults); }
  try {
    const d = await api(`/logs/recent?lines=${S.lf.lines}`);
    const srv = parseWall(d.server_time); L.skew = srv ? srv - Date.now() : 0;
    L.raw = (d.logs || []).length; L.entries = parseLog(d.logs || []);
    L.runs = attribute(L.entries, [...S.meta.jobs.map(j => j.job_id), ...L.entries.map(x => /Starting execution for job: (\S+)/.exec(x.msg)?.[1])]);
    L.error = ''; L.loaded = true;
  } catch (e) { if (e.status === 401) return; L.error = e.message; }
  L.loading = false; paintCounts();
  if (S.route !== 'logs') return;
  if (S.lf.run && !L.runs.has(S.lf.run)) S.lf.run = '';
  if (silent) refreshLogRegions(); else renderPage();
}
function rangeBounds() {
  const l = S.lf;
  if (l.range === 'custom') return [l.from ? parseWall(l.from) : -Infinity, l.to ? parseWall(l.to) + 999 : Infinity];
  const r = RANGES.find(x => x[0] === l.range); return r && r[2] ? [srvNow() - r[2], Infinity] : [-Infinity, Infinity];
}
const inJob = (x, job) => job === '__all' || (job === '__system' ? !x.job : x.job === job);
function logsInScope(ignoreJob = false) { const [a, b] = rangeBounds(); return S.lg.entries.filter(x => x.t >= a && x.t <= b && (ignoreJob || inJob(x, S.lf.job))); }
function logsFiltered() {
  const l = S.lf, q = l.q.toLowerCase();
  return logsInScope().filter(x => l.levels.includes(x.level) && (!l.logger || x.logger === l.logger) && (!l.run || x.run === l.run) && (!q || x.msg.toLowerCase().includes(q) || (x.job || '').toLowerCase().includes(q)));
}
function applyLogQuery(q) {
  if (![...q.keys()].length) return;
  const l = S.lf;
  l.job = q.get('job') || '__all'; l.run = q.get('run') || ''; l.q = q.get('q') || ''; l.logger = q.get('logger') || '';
  l.levels = q.get('lv') != null ? q.get('lv').split(',').filter(x => LV.includes(x)) : [...DEFAULT_LEVELS];
  l.range = RANGES.some(r => r[0] === q.get('range')) ? q.get('range') : '24h';
  l.from = l.range === 'custom' ? q.get('from') || '' : ''; l.to = l.range === 'custom' ? q.get('to') || '' : '';
  S.logLimit = 60;
}
function syncLogHash() {
  const l = S.lf, q = new URLSearchParams();
  if (l.job !== '__all') q.set('job', l.job);
  if (l.levels.join(',') !== DEFAULT_LEVELS.join(',')) q.set('lv', l.levels.join(','));
  if (l.q) q.set('q', l.q); if (l.run) q.set('run', l.run); if (l.logger) q.set('logger', l.logger);
  if (l.range !== '24h') q.set('range', l.range);
  if (l.range === 'custom') { if (l.from) q.set('from', l.from); if (l.to) q.set('to', l.to); }
  const qs = q.toString(); history.replaceState(null, '', '#/logs' + (qs ? '?' + qs : ''));
}
function viewLogs() {
  return `<div class="page-head"><div><h1 class="t-page">System logs</h1><p class="t-body2" style="margin:4px 0 0">Agent log, split by job and grouped by run · times are the agent host’s clock</p></div>
    <div class="btn-group"><button class="btn btn-secondary" id="lg-copy">${I('copy')}Copy</button><button class="btn btn-secondary" id="lg-dl">${I('download')}Download</button><button class="btn btn-secondary" id="lg-refresh">${I('refresh')}Refresh</button></div></div>
  <div class="logs-layout">
    <nav class="card joblist" aria-label="Filter logs by job" id="lg-rail">${viewRail()}</nav>
    <section class="card" style="min-width:0" aria-label="Log lines">
      <div class="log-toolbar" role="search" id="lg-toolbar">${viewLogToolbar()}</div>
      <div class="log-sub" style="background:var(--ff-surface)"><span class="label" style="margin-right:4px">View</span>
        <button class="chip" aria-pressed="${S.lf.group}" data-opt="group">${I('list')}Group by run</button>
        <button class="chip" aria-pressed="${S.lf.wrap}" data-opt="wrap">${I('wrap')}Wrap lines</button>
        <button class="chip" aria-pressed="${S.lf.live}" data-opt="live" title="Reload the log every 3 seconds">${S.lf.live ? '<span class="dot" aria-hidden="true"></span>' : I('tail')}Live tail</button>
        <span class="spacer"></span>
        <label class="label" for="lg-order">Order</label>${select('lg-order', [['desc', 'Newest first'], ['asc', 'Oldest first']], S.lf.order, 'style="width:170px"')}
      </div>
      <div id="lg-results">${viewLogResults()}</div>
    </section>
  </div>`;
}
function viewRail() {
  const l = S.lf, L = S.lg;
  if (!L.loaded) return `<h2 class="t-over">Jobs</h2>${Array.from({ length: 4 }, () => `<div class="jl-item"><div class="skel" style="height:16px;width:70%"></div></div>`).join('')}`;
  const scope = logsInScope(true);
  const cnt = job => { const xs = scope.filter(x => inJob(x, job)); return { t: xs.length, e: xs.filter(x => x.level === 'ERROR').length, w: xs.filter(x => x.level === 'WARNING').length }; };
  const item = (job, name, sub, dot, ic) => { const c = cnt(job); return `<button class="jl-item" data-job="${h(job)}" aria-current="${l.job === job}">${dot ? `<span class="jl-dot" style="background:${dot}" aria-hidden="true"></span>` : I(ic)}<span style="min-width:0"><span class="jl-name${dot ? ' mono' : ''}" style="display:block">${h(name)}</span><span class="jl-sub">${sub}</span></span><span class="jl-counts">${c.e ? `<span class="cnt e" title="${c.e} errors">${c.e}</span>` : ''}${c.w ? `<span class="cnt w" title="${c.w} warnings">${c.w}</span>` : ''}${!c.e && !c.w ? `<span class="cnt t" title="${c.t} lines">${c.t}</span>` : ''}</span></button>`; };
  const cfg = Object.fromEntries(S.meta.jobs.map(j => [j.job_id, j]));
  const ids = [...new Set([...S.meta.jobs.map(j => j.job_id), ...L.entries.map(x => x.job).filter(Boolean)])];
  return `<h2 class="t-over">Jobs</h2>${item('__all', 'All jobs', 'Everything', '', 'layers')}
    ${ids.map(id => { const j = cfg[id]; return item(id, id, j ? `${j.enabled ? 'Enabled' : 'Disabled'} · ${cronText(j.schedule)}` : 'Not in config', j?.enabled ? 'var(--ff-success)' : 'var(--ff-border-strong)'); }).join('')}
    ${item('__system', 'Agent & scheduler', 'Startup, reloads, sign-ins', '', 'server')}`;
}
function viewLevels() {
  const l = S.lf, scope = logsInScope().filter(x => (!l.logger || x.logger === l.logger) && (!l.run || x.run === l.run));
  return LV.map(v => `<button class="chip lv-${v}" aria-pressed="${l.levels.includes(v)}" data-lv="${v}">${v[0] + v.slice(1).toLowerCase()}<span class="n">${scope.filter(x => x.level === v).length.toLocaleString()}</span></button>`).join('');
}
function viewLogToolbar() {
  const l = S.lf, L = S.lg;
  const picked = l.job !== '__all' && l.job !== '__system';
  const [a, b] = rangeBounds();
  const runs = picked ? [...L.runs.values()].filter(r => r.job === l.job && r.t >= a && r.t <= b).sort((x, y) => y.t - x.t) : [];
  const loggers = [...new Set(logsInScope().map(x => x.logger))].sort(); if (l.logger && !loggers.includes(l.logger)) loggers.push(l.logger);
  const runLabel = r => `${fDT(r.t)} · ${RUN_STATUS[r.status]?.[1] || r.status} · ${r.ok} ok / ${r.fail} failed`;
  return `<div class="grid">
    ${field('Search messages', `<div class="input-wrap has-action">${I('search')}<input class="input" id="lg-q" value="${h(l.q)}" placeholder="e.g. failed, report_2026, 10.0.0.5" autocomplete="off" spellcheck="false">${l.q ? `<button type="button" class="btn btn-ghost btn-icon input-action" id="lg-q-x" aria-label="Clear search" title="Clear search">${I('x')}</button>` : ''}</div>`, { id: 'lg-q', cls: 'c-6' })}
    ${field('Time range', select('lg-range', RANGES.map(r => [r[0], r[1]]), l.range), { id: 'lg-range', cls: 'c-3' })}
    ${field('Logger', select('lg-logger', [['', 'All loggers'], ...loggers.map(x => [x, x.replace('fileflow_agent.', '')])], l.logger), { id: 'lg-logger', cls: 'c-3' })}
    ${field('Run', select('lg-run', [['', picked ? `All runs (${runs.length})` : 'Pick a job to filter by run'], ...runs.map(r => [r.id, runLabel(r)])], l.run, picked ? '' : 'disabled'), { id: 'lg-run', cls: 'c-6' })}
    <div class="field c-6"><span class="label" id="lv-l">Levels</span><div class="lvl-chips" role="group" aria-labelledby="lv-l" id="lg-levels">${viewLevels()}</div></div>
    ${l.range === 'custom' ? field('From', `<input class="input" type="datetime-local" step="1" id="lg-from" value="${h(l.from)}">`, { id: 'lg-from', cls: 'c-3', help: 'Agent host time' }) + field('To', `<input class="input" type="datetime-local" step="1" id="lg-to" value="${h(l.to)}">`, { id: 'lg-to', cls: 'c-3' }) : ''}
  </div>`;
}
function viewLogResults() {
  const l = S.lf, L = S.lg;
  if (!L.loaded && !L.error) return `<div class="log-sub"><div class="skel" style="height:16px;width:220px"></div></div><div class="log-view" aria-busy="true">${Array.from({ length: 12 }, (_, i) => `<div class="lg"><div class="skel" style="height:14px"></div><div class="skel" style="height:14px;width:60px"></div><div class="skel" style="height:14px"></div><div class="skel" style="height:14px;width:${50 + (i * 37) % 45}%"></div></div>`).join('')}</div><span class="sr-only" role="status">Loading log lines</span>`;
  if (L.error && !L.loaded) return stateBlock('error', 'Couldn’t read the agent log', `${h(L.error)} The agent keeps running and logging; only the dashboard is affected.`, retryBtn());
  if (!L.entries.length) return stateBlock('empty', 'No log lines yet', 'Lines appear as soon as the agent starts or a job runs. The agent writes to <span class="code-inline">logs/fileflow.log</span>.', '');
  const rows = logsFiltered(); const total = logsInScope().length;
  const run = l.run ? L.runs.get(l.run) : null;
  const tags = [];
  if (l.job !== '__all') tags.push(['job', l.job === '__system' ? 'Agent & scheduler' : l.job]);
  if (l.q) tags.push(['q', `“${l.q}”`]);
  if (run) tags.push(['run', 'Run ' + fTime(run.t)]);
  if (l.logger) tags.push(['logger', l.logger.replace('fileflow_agent.', '')]);
  if (l.levels.length < 4) tags.push(['lv', l.levels.map(x => x[0] + x.slice(1).toLowerCase()).join(', ') || 'No levels']);
  const sub = `<div class="log-sub"><span class="t-body2" role="status"><strong style="color:var(--ff-text)">${rows.length.toLocaleString()}</strong> of ${total.toLocaleString()} lines</span>
    ${tags.map(([k, v]) => `<span class="tag">${h(v)}<button type="button" data-unlf="${k}" aria-label="Remove filter ${h(v)}" title="Remove filter">${I('x')}</button></span>`).join('')}
    ${tags.length ? '<button class="btn btn-ghost" id="lg-clear">Clear all</button>' : ''}
    ${L.error || L.raw >= l.lines ? '<span class="spacer"></span>' : ''}
    ${L.error ? `<span class="t-meta" style="color:var(--ff-danger)">Last refresh failed: ${h(L.error)}</span>` : ''}
    ${L.raw >= l.lines ? (l.lines < LOAD_STEPS[LOAD_STEPS.length - 1]
      ? `<button class="btn btn-ghost" id="lg-older" title="Only the last ${l.lines.toLocaleString()} lines of the log file are loaded">${I('download')}Load older lines</button>`
      : `<span class="t-meta">Last ${l.lines.toLocaleString()} lines of the log file</span>`) : ''}</div>`;
  if (!rows.length) return sub + stateBlock('filter', 'No lines match', 'Nothing in this job and time range matches your filters. Try a wider range or turn on more levels.', `<button class="btn btn-secondary" id="lg-clear2">${I('x')}Clear filters</button>`);
  const short = l.range === '15m' || l.range === '1h';
  const line = x => `<div class="lg l-${x.level}"><span class="ts" title="${h(x.ts)}">${short ? fTime(x.t) : fDate(x.t) + ' ' + fTime(x.t)}</span><span><span class="lvl ${x.level}">${x.level}</span></span><span class="jb" title="${h(x.job || 'agent')}">${h(x.job || 'agent')}</span><span class="msg">${hl(x.msg, l.q)}<span class="lgr">${h(x.logger)}</span></span></div>`;
  const ord = l.order === 'desc' ? -1 : 1;
  let body;
  if (l.group) {
    const groups = new Map(); rows.forEach(x => { const k = x.run || 'sys@' + Math.floor(x.t / HR); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    const arr = [...groups.entries()].sort((a, b) => (a[1][0].t - b[1][0].t) * ord); const shown = arr.slice(0, S.logLimit);
    body = shown.map(([k, xs], gi) => {
      const r = L.runs.get(k); const open = S.runOpen[k] ?? (gi < 8);
      const lines = ord < 0 ? [...xs].reverse() : xs; const dur = r ? Math.max(0, Math.round((r.end - r.t) / 1000)) : 0;
      return `<div class="run" data-open="${open}"><button class="run-head" data-run="${h(k)}" aria-expanded="${open}">
        ${I('chevron', 'chev')}<span class="rt">${fDT(r ? r.t : xs[0].t)}</span>${r ? runBadge(r.status) : runBadge('system')}
        <span class="mono" style="font-weight:600">${h(r ? r.job : 'agent')}</span>
        <span class="rm">${plural(xs.length, 'line')}${r ? ` · ${r.ok} ok · ${r.dup} dup · ${r.fail} failed · ${dur}s` : ''}</span></button>
        <div class="run-lines">${lines.map(line).join('')}</div></div>`;
    }).join('');
    if (arr.length > S.logLimit) body += `<div class="state" style="min-height:0;padding:24px"><button class="btn btn-secondary" id="lg-more">Show ${Math.min(60, arr.length - S.logLimit)} more runs</button><p class="t-meta">${(arr.length - S.logLimit).toLocaleString()} older runs hidden</p></div>`;
  } else {
    const sorted = ord < 0 ? [...rows].reverse() : rows; const shown = sorted.slice(0, S.logLimit * 10);
    body = shown.map(line).join('') + (sorted.length > shown.length ? `<div class="state" style="min-height:0;padding:24px"><button class="btn btn-secondary" id="lg-more">Show more lines</button><p class="t-meta">${(sorted.length - shown.length).toLocaleString()} more lines</p></div>` : '');
  }
  return sub + `<div class="log-view${l.wrap ? ' wrap' : ''}" id="lg-view" tabindex="0" aria-label="Log output">${body}</div>`;
}
function refreshLogRegions() {
  const view = $('#lg-view'); const top = view ? view.scrollTop : 0;
  paintRegion('#lg-rail', viewRail);
  const lv = $('#lg-levels'); if (lv) { const f = document.activeElement?.dataset?.lv; lv.innerHTML = viewLevels(); if (f) $(`[data-lv="${f}"]`)?.focus(); }
  paintRegion('#lg-results', viewLogResults);
  const nv = $('#lg-view'); if (nv) nv.scrollTop = top;
}
function setLive() {
  clearInterval(liveTimer);
  if (S.lf.live && S.route === 'logs') liveTimer = setInterval(() => { if (S.route !== 'logs' || !S.lf.live) return clearInterval(liveTimer); if (!document.hidden) loadLogs(true); }, 3000);
}
function bindLogs() {
  const pg = $('#page'), l = S.lf;
  const results = () => { syncLogHash(); refreshLogRegions(); };
  const full = () => { syncLogHash(); renderPage(); };
  $('#lg-q').addEventListener('input', debounce(e => {
    const had = !!l.q; l.q = e.target.value; S.logLimit = 60;
    if (had !== !!l.q) { full(); const q = $('#lg-q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } else results();
  }, 150));
  pg.addEventListener('change', e => {
    const idv = e.target.id, v = e.target.value;
    if (idv === 'lg-range') { l.range = v; l.run = ''; full(); $('#lg-range').focus(); }
    else if (idv === 'lg-run') { l.run = v; full(); $('#lg-run').focus(); }
    else if (idv === 'lg-logger') { l.logger = v; full(); $('#lg-logger').focus(); }
    else if (idv === 'lg-from') { l.from = v; results(); }
    else if (idv === 'lg-to') { l.to = v; results(); }
    else if (idv === 'lg-order') { l.order = v; results(); }
  });
  pg.addEventListener('click', e => {
    const jb = e.target.closest('[data-job]'); if (jb) { l.job = jb.dataset.job; l.run = ''; l.logger = ''; S.logLimit = 60; full(); $(`[data-job="${CSS.escape(jb.dataset.job)}"]`)?.focus(); return; }
    const lv = e.target.closest('[data-lv]'); if (lv) { const v = lv.dataset.lv; l.levels = l.levels.includes(v) ? l.levels.filter(x => x !== v) : LV.filter(x => x === v || l.levels.includes(x)); results(); return; }
    const op = e.target.closest('[data-opt]'); if (op) { const k = op.dataset.opt; l[k] = !l[k]; if (k === 'live') setLive(); full(); $(`[data-opt="${k}"]`)?.focus(); return; }
    const rh = e.target.closest('[data-run]'); if (rh) { const k = rh.dataset.run; const box = rh.parentElement; const open = box.dataset.open !== 'true'; box.dataset.open = open; rh.setAttribute('aria-expanded', open); S.runOpen[k] = open; return; }
    const un = e.target.closest('[data-unlf]');
    if (un) { const k = un.dataset.unlf; if (k === 'job') { l.job = '__all'; l.run = ''; } if (k === 'q') l.q = ''; if (k === 'run') l.run = ''; if (k === 'logger') l.logger = ''; if (k === 'lv') l.levels = [...LV]; full(); return; }
    if (e.target.closest('#lg-clear,#lg-clear2')) { Object.assign(l, { job: '__all', levels: [...DEFAULT_LEVELS], logger: '', run: '', q: '', range: '24h', from: '', to: '' }); full(); return; }
    if (e.target.closest('#lg-q-x')) { l.q = ''; full(); $('#lg-q').focus(); return; }
    if (e.target.closest('#lg-more')) { S.logLimit += 60; results(); return; }
    if (e.target.closest('#lg-older')) { l.lines = LOAD_STEPS.find(n => n > l.lines) || l.lines; btnLoading($('#lg-older'), 'Loading…'); loadLogs(true); return; }
    if (e.target.closest('#lg-refresh,[data-retry]')) { btnLoading($('#lg-refresh'), 'Refreshing…'); loadLogs(S.lg.loaded).then(() => btnReset($('#lg-refresh'))); return; }
    const out = () => logsFiltered().sort((a, b) => a.t - b.t || a.id - b.id).map(x => x.raw).join('\n');
    if (e.target.closest('#lg-copy')) { const n = logsFiltered().length; navigator.clipboard.writeText(out()).then(() => toast(`Copied ${plural(n, 'line')}`), () => toast('The browser blocked the clipboard. Use Download instead.', 'bad')); return; }
    if (e.target.closest('#lg-dl')) {
      const n = logsFiltered().length; const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([out() + '\n'], { type: 'text/plain' }));
      a.download = `fileflow_${l.job === '__all' ? 'all' : l.job === '__system' ? 'agent' : l.job}_${l.range}.log`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast(`Downloaded ${plural(n, 'line')}`);
    }
  });
}

/* ======================= USERS & ACCESS ======================= */
const ROLE_INFO = {
  admin: ['shield', 'Admin', 'Edit and run jobs, add and revoke viewers'],
  viewer: ['eye', 'Viewer', 'Read-only: overview, job settings with secrets hidden, logs'],
};
async function loadUsers() {
  const U = S.us; U.loading = true; U.error = ''; if (S.route === 'users') paintRegion('#u-results', viewUserTable);
  try { const d = await api('/api/users'); U.list = d.users || []; U.assignable = d.assignable_roles || []; U.loaded = true; }
  catch (e) { U.loading = false; if (e.status === 401) return; if (e.status === 403) { toast('You no longer have access to user management', 'bad'); refreshMe(); return; } U.error = e.message; }
  U.loading = false; paintCounts();
  if (S.route === 'users') renderPage();
}
function usersFiltered() {
  const f = S.uf, q = f.q.toLowerCase();
  return S.us.list.filter(u => (!q || u.username.toLowerCase().includes(q) || (u.display_name || '').toLowerCase().includes(q))
    && (!f.role || u.role === f.role) && (!f.status || (f.status === 'active') === !!u.is_active));
}
function viewUsers() {
  const U = S.us, list = U.list;
  const kpi = (ic, cls, label, v, sub) => `<article class="card kpi"><div class="kpi-ic ${cls}">${I(ic)}</div><div><div class="t-over">${label}</div>${U.loaded ? `<div class="kpi-v">${v.toLocaleString()}</div>` : '<div class="skel" style="height:32px;width:60px;margin-top:6px"></div>'}<div class="t-meta">${sub}</div></div></article>`;
  const active = list.filter(u => u.is_active);
  const intro = isSuper()
    ? '<strong>You are the super admin.</strong> You can add admins and viewers, change their access, revoke or restore them, and delete accounts. Your own account is protected: it can’t be revoked, demoted or deleted.'
    : '<strong>Admins manage viewers.</strong> You can add viewers, reset their passwords, and revoke or restore their access. Only the super admin can add or change admins.';
  return `<div class="page-head"><div><h1 class="t-page">Users &amp; access</h1><p class="t-body2" style="margin:4px 0 0">Who can sign in to this dashboard, and what they can do</p></div>
    <button class="btn btn-primary" id="u-add" ${U.loaded && U.assignable.length ? '' : 'disabled'}>${I('userplus')}Add user</button></div>
  <div class="alert alert-info" role="note">${I('info')}<div>${intro}</div></div>
  <section class="kpis k3" aria-label="User summary">
    ${kpi('users', 'i-brand', 'Active users', active.length, `${plural(list.length, 'account')} in total`)}
    ${kpi('shield', 'i-brand', 'Admins', active.filter(u => u.role !== 'viewer').length, 'Including the super admin')}
    ${kpi('ban', 'i-danger', 'Revoked', list.length - active.length, 'Can’t sign in until restored')}
  </section>
  <section class="card" aria-labelledby="ul-h">
    <div class="card-head"><div><h2 class="t-section" id="ul-h">Accounts</h2><div class="t-meta sub">Access changes apply on the user’s next request; revoked users are signed out at once</div></div></div>
    <form class="filters" id="u-form" role="search" aria-label="Filter users">
      <div class="grid">
        ${field('Search', `<div class="input-wrap">${I('search')}<input class="input" id="u-q" value="${h(S.uf.q)}" placeholder="Name or username" autocomplete="off" spellcheck="false"></div>`, { id: 'u-q', cls: 'c-6' })}
        ${field('Access', select('u-role', [['', 'All access levels'], ['super_admin', 'Super admin'], ['admin', 'Admin'], ['viewer', 'Viewer']], S.uf.role), { id: 'u-role', cls: 'c-3' })}
        ${field('Status', select('u-status', [['', 'All statuses'], ['active', 'Active'], ['revoked', 'Revoked']], S.uf.status), { id: 'u-status', cls: 'c-3' })}
      </div>
    </form>
    <div id="u-results">${viewUserTable()}</div>
  </section>`;
}
function viewUserTable() {
  const U = S.us;
  const head = '<thead><tr><th>User</th><th>Access</th><th>Status</th><th>Created</th><th>Last sign-in</th><th class="num">Actions</th></tr></thead>';
  if (!U.loaded && !U.error) return `<div class="table-wrap" aria-busy="true"><table class="tbl">${head}<tbody>${skelRows(4, 6)}</tbody></table></div><span class="sr-only" role="status">Loading users</span>`;
  if (U.error) return stateBlock('error', 'Couldn’t load users', `The agent API at <span class="code-inline">/api/users</span> answered: ${h(U.error)}`, retryBtn());
  const rows = usersFiltered();
  if (!rows.length) return stateBlock('filter', 'No users match these filters', 'Try another name, or show all access levels and statuses.', `<button type="button" class="btn btn-secondary" id="u-clear">${I('x')}Clear filters</button>`);
  const iconBtn = (act, ic, label, u, danger = false) => `<button type="button" class="btn btn-ghost btn-icon" data-uact="${act}" data-u="${h(u.username)}" aria-label="${label} ${h(u.username)}" title="${label}"${danger ? ' style="color:var(--ff-danger)"' : ''}>${I(ic)}</button>`;
  return `<div class="table-wrap"><table class="tbl">${head}<tbody>${rows.map(u => {
    const name = u.display_name || u.username; const created = parseUTC(u.created_at), seen = parseUTC(u.last_login_at), revoked = parseUTC(u.revoked_at);
    let actions;
    if (u.is_self) actions = `<button type="button" class="btn btn-secondary" data-uact="self-pw">${I('key')}Change password</button>`;
    else if (u.role === 'super_admin') actions = `<span class="protected">${I('lock')}Protected</span>`;
    else if (!u.can_manage) actions = '<span class="t-meta">Super admin only</span>';
    else actions = `<div class="btn-group">${U.assignable.length > 1 ? iconBtn('access', 'pencil', 'Change access for', u) : ''}${iconBtn('reset', 'key', 'Reset password for', u)}${u.is_active ? iconBtn('revoke', 'ban', 'Revoke access for', u, true) : iconBtn('restore', 'undo', 'Restore access for', u)}${isSuper() ? iconBtn('delete', 'trash', 'Delete', u, true) : ''}</div>`;
    return `<tr class="${u.is_active ? '' : 'is-revoked'}">
      <td><div class="ucell"><div class="avatar r-${h(u.role)}${u.is_active ? '' : ' is-off'}" aria-hidden="true">${u.role === 'super_admin' ? I('crown') : h(name[0].toUpperCase())}</div><div style="min-width:0"><strong>${h(name)}${u.is_self ? '<span class="you">(you)</span>' : ''}</strong><span class="mono">${h(u.username)}</span></div></div></td>
      <td>${roleBadge(u.role)}</td>
      <td>${u.is_active ? badge('b-success', 'Active') : badge('b-danger', 'Revoked', true, revoked ? `Revoked by ${u.revoked_by || 'unknown'} on ${new Date(revoked).toLocaleString()}` : '')}</td>
      <td>${created ? `${fDay(created)} <span class="t-meta">· by <span class="mono">${h(u.created_by || 'system')}</span></span>` : '—'}</td>
      <td>${seen ? `<span title="${h(new Date(seen).toLocaleString())}">${ago(seen)}</span>` : '<span class="t-meta">Never</span>'}</td>
      <td class="actions num">${actions}</td></tr>`;
  }).join('')}</tbody></table></div>
  <div class="table-foot"><span class="t-meta">Showing ${plural(rows.length, 'user')} of ${S.us.list.length.toLocaleString()}</span></div>`;
}

/* ---- user forms ---- */
function genPassword(n = 16) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%*-_';
  const r = new Uint32Array(n); crypto.getRandomValues(r); return [...r].map(x => A[x % A.length]).join('');
}
const pwField = (idv, label, { help = '', gen = false, autocomplete = 'new-password' } = {}) => field(label,
  `<div class="row" style="gap:8px;flex-wrap:nowrap"><div class="input-wrap has-action" style="flex:1"><input class="input mono" id="${idv}" type="password" autocomplete="${autocomplete}" spellcheck="false"><button type="button" class="btn btn-ghost btn-icon input-action" data-showpw="${idv}" aria-label="Show ${label.toLowerCase()}" title="Show">${I('eye')}</button></div>
  ${gen ? `<button type="button" class="btn btn-secondary" data-genpw="${idv}" title="Generate a strong password">${I('wand')}Generate</button><button type="button" class="btn btn-ghost btn-icon" data-copypw="${idv}" aria-label="Copy password" title="Copy password">${I('copy')}</button>` : ''}</div>`,
  { id: idv, cls: '', help });
const roleOpts = (name, current, allowed) => `<div class="role-opts" role="radiogroup" aria-label="Access">${['admin', 'viewer'].map(r => {
  const [ic, t, d] = ROLE_INFO[r]; const ok = allowed.includes(r);
  return `<label class="role-opt"><input type="radio" name="${name}" value="${r}" ${current === r ? 'checked' : ''} ${ok ? '' : 'disabled'}><div><strong>${I(ic)}${t}</strong><span>${d}${ok ? '' : ' · only the super admin can give this'}</span></div></label>`;
}).join('')}</div>`;
function bindPwTools(form) {
  form.addEventListener('click', e => {
    const s = e.target.closest('[data-showpw]');
    if (s) { const i = $('#' + s.dataset.showpw, form); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; s.innerHTML = I(show ? 'eyeoff' : 'eye'); s.setAttribute('aria-label', (show ? 'Hide' : 'Show') + ' password'); s.title = show ? 'Hide' : 'Show'; }
    const g = e.target.closest('[data-genpw]');
    if (g) { const i = $('#' + g.dataset.genpw, form); i.value = genPassword(); i.type = 'text'; i.dispatchEvent(new Event('input', { bubbles: true })); const sb = $(`[data-showpw="${g.dataset.genpw}"]`, form); if (sb) { sb.innerHTML = I('eyeoff'); sb.title = 'Hide'; sb.setAttribute('aria-label', 'Hide password'); } i.focus(); }
    const c = e.target.closest('[data-copypw]');
    if (c) { const v = $('#' + c.dataset.copypw, form).value; if (!v) return; navigator.clipboard.writeText(v).then(() => toast('Password copied. Share it over a secure channel.'), () => toast('The browser blocked the clipboard. Select and copy the password instead.', 'bad')); }
  });
}
const checkPw = (ctx, idv, v) => { if (v.length < 8) { ctx.fieldError(idv, v ? 'At least 8 characters' : 'Enter a password'); return false; } return true; };

function addUser() {
  return modal({
    icon: 'userplus', tone: 'brand', lg: true, title: 'Add user', sub: 'They sign in with this username and password. You can revoke access at any time.', confirm: 'Add user', busy: 'Adding…',
    body: `<div class="stack" style="gap:16px">
      ${field('Username', '<input class="input mono" id="nu-u" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="e.g. j.doe">', { id: 'nu-u', cls: '', help: '3–32 characters: letters, numbers, dot, dash, underscore' })}
      ${field('Display name', '<input class="input" id="nu-n" autocomplete="off" placeholder="e.g. Jane Doe">', { id: 'nu-n', cls: '', opt: true })}
      <div class="field"><span class="label">Access</span>${roleOpts('nu-r', 'viewer', S.us.assignable)}</div>
      ${pwField('nu-p', 'Password', { gen: true, help: 'At least 8 characters. Share it securely; they can change it after signing in.' })}
    </div>`,
    onOpen: bindPwTools,
    onSubmit: async ctx => {
      ctx.clearErrors(); const f = ctx.form;
      const username = $('#nu-u', f).value.trim(), display_name = $('#nu-n', f).value.trim(), password = $('#nu-p', f).value, role = $('input[name="nu-r"]:checked', f)?.value;
      let ok = true;
      if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) { ctx.fieldError('nu-u', username ? 'Use 3–32 letters, numbers, dot, dash or underscore' : 'Enter a username'); ok = false; }
      if (!checkPw(ctx, 'nu-p', password)) ok = false;
      if (!ok) { $('[aria-invalid]', f).focus(); return false; }
      const u = await api('/api/users', { method: 'POST', body: { username, display_name: display_name || null, password, role } });
      toast(`Added <strong>${h(u.username)}</strong> with ${h((ROLE[u.role]?.[1] || u.role).toLowerCase())} access`);
      return true;
    },
  }).then(done => { if (done) loadUsers(); });
}
function changeAccess(u) {
  return modal({
    icon: 'pencil', tone: 'brand', title: `Change access for ${h(u.display_name || u.username)}`, sub: 'Applies on their next request — no need to sign them out.', confirm: 'Save access',
    body: roleOpts('ca-r', u.role, S.us.assignable),
    onSubmit: async ctx => {
      const role = $('input[name="ca-r"]:checked', ctx.form)?.value;
      if (!role || role === u.role) return true;
      await api(`/api/users/${encodeURIComponent(u.username)}`, { method: 'PATCH', body: { role } });
      toast(`<strong>${h(u.username)}</strong> now has ${h(ROLE[role][1].toLowerCase())} access`); return true;
    },
  }).then(done => { if (done) loadUsers(); });
}
function resetPassword(u) {
  return modal({
    icon: 'key', tone: 'brand', lg: true, title: `Reset password for ${h(u.display_name || u.username)}`, sub: 'Their current sessions end and they sign in with the new password.', confirm: 'Reset password', busy: 'Resetting…',
    body: pwField('rp-p', 'New password', { gen: true, help: 'At least 8 characters. Share it securely.' }),
    onOpen: bindPwTools,
    onSubmit: async ctx => {
      ctx.clearErrors(); const v = $('#rp-p', ctx.form).value;
      if (!checkPw(ctx, 'rp-p', v)) { $('#rp-p', ctx.form).focus(); return false; }
      await api(`/api/users/${encodeURIComponent(u.username)}/password`, { method: 'POST', body: { new_password: v } });
      toast(`Password reset for <strong>${h(u.username)}</strong>. Their sessions were signed out.`); return true;
    },
  }).then(done => { if (done) loadUsers(); });
}
function changeOwnPassword() {
  return modal({
    icon: 'key', tone: 'brand', lg: true, title: 'Change your password', sub: 'Your other sessions are signed out; this one stays signed in.', confirm: 'Change password', busy: 'Changing…',
    body: `<div class="stack" style="gap:16px">${pwField('op-c', 'Current password', { autocomplete: 'current-password' })}${pwField('op-n', 'New password', { help: 'At least 8 characters.' })}${pwField('op-r', 'Confirm new password')}</div>`,
    onOpen: bindPwTools,
    onSubmit: async ctx => {
      ctx.clearErrors(); const f = ctx.form; const cur = $('#op-c', f).value, nw = $('#op-n', f).value, rep = $('#op-r', f).value;
      let ok = true;
      if (!cur) { ctx.fieldError('op-c', 'Enter your current password'); ok = false; }
      if (!checkPw(ctx, 'op-n', nw)) ok = false;
      else if (nw !== rep) { ctx.fieldError('op-r', 'Doesn’t match the new password'); ok = false; }
      if (!ok) { $('[aria-invalid]', f).focus(); return false; }
      const d = await api('/api/auth/password', { method: 'POST', body: { current_password: cur, new_password: nw } });
      signedIn(d, { announce: false }); paintUser(); toast('Password changed. Your other sessions were signed out.'); return true;
    },
  });
}
async function userAction(act, u) {
  const name = h(u.display_name || u.username);
  if (act === 'access') return changeAccess(u);
  if (act === 'reset') return resetPassword(u);
  try {
    if (act === 'revoke') {
      if (!await confirmModal({ title: `Revoke access for ${name}?`, body: 'They’re signed out right away and can’t sign in until access is restored. Their account and history stay.', confirm: 'Revoke access', icon: 'ban' })) return;
      await api(`/api/users/${encodeURIComponent(u.username)}/revoke`, { method: 'POST' });
      toast(`Revoked access for <strong>${h(u.username)}</strong>`);
    }
    if (act === 'restore') {
      await api(`/api/users/${encodeURIComponent(u.username)}/restore`, { method: 'POST' });
      toast(`Restored access for <strong>${h(u.username)}</strong>. They sign in with their existing password.`);
    }
    if (act === 'delete') {
      if (!await confirmModal({ title: `Delete ${name}?`, body: 'The account is removed permanently. To only block sign-in, revoke access instead.', confirm: 'Delete user' })) return;
      await api(`/api/users/${encodeURIComponent(u.username)}`, { method: 'DELETE' });
      toast(`Deleted <strong>${h(u.username)}</strong>`);
    }
  } catch (e) { if (e.status === 401) return; toast(h(e.message), 'bad'); }
  loadUsers();
}
function bindUsers() {
  const pg = $('#page');
  const refresh = () => paintRegion('#u-results', viewUserTable);
  $('#u-form').onsubmit = e => e.preventDefault();
  $('#u-q').addEventListener('input', debounce(e => { S.uf.q = e.target.value.trim(); refresh(); }, 120));
  pg.addEventListener('change', e => { if (e.target.id === 'u-role') { S.uf.role = e.target.value; refresh(); } if (e.target.id === 'u-status') { S.uf.status = e.target.value; refresh(); } });
  pg.addEventListener('click', e => {
    if (e.target.closest('#u-add')) return addUser();
    if (e.target.closest('[data-retry]')) return loadUsers();
    if (e.target.closest('#u-clear')) { S.uf = { q: '', role: '', status: '' }; renderPage(); return; }
    const b = e.target.closest('[data-uact]'); if (!b) return;
    if (b.dataset.uact === 'self-pw') return changeOwnPassword();
    const u = S.us.list.find(x => x.username === b.dataset.u); if (u) userAction(b.dataset.uact, u);
  });
}

/* ======================= BOOT ======================= */
window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user) onTick(); });

(async function boot() {
  const saved = session.get();
  if (saved?.token) {
    S.token = saved.token;
    try { const me = await api('/api/auth/me'); signedIn(me, { announce: false }); }
    catch { S.token = null; S.user = null; session.clear(); }
  }
  route();
})();
})();
