// ─── Auth Session ───────────────────────────────────────────────────────────

const SESSION_KEY = 'fileflow_session';

function getSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; }
}
function saveSession(data) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
}
function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
}

/** All API calls go through authFetch so the Bearer token is always sent. */
async function authFetch(url, options = {}) {
    const session = getSession();
    if (session?.token) {
        options.headers = { ...(options.headers || {}), Authorization: `Bearer ${session.token}` };
    }
    const res = await fetch(url, options);
    if (res.status === 401) {
        clearSession();
        showLoginPage();
        throw new Error('Session expired — please log in again');
    }
    return res;
}

function showLoginPage()    { document.getElementById('login-overlay').classList.remove('hidden'); }
function hideLLoginPage()   { document.getElementById('login-overlay').classList.add('hidden'); }

/** Disable all write controls for viewer role */
function applyRole(role) {
    if (role === 'admin') return;  // admin sees everything

    // Hide Save + Add Job buttons
    const saveBtn    = document.getElementById('save-config-btn');
    const addJobBtn  = document.getElementById('add-job-btn');
    if (saveBtn)   { saveBtn.style.display   = 'none'; }
    if (addJobBtn) { addJobBtn.style.display = 'none'; }

    // We'll also lock cards after they're rendered — see renderJobCards patch
    document.body.setAttribute('data-role', 'viewer');
}

/** After job cards render, lock all inputs/buttons for viewers */
function lockCardsForViewer() {
    if (document.body.getAttribute('data-role') !== 'viewer') return;
    document.querySelectorAll('.job-card input, .job-card select, .job-card textarea').forEach(el => {
        el.setAttribute('readonly', 'true');
        el.setAttribute('disabled', 'true');
    });
    document.querySelectorAll('.job-card .toggle, .job-card .step-pill, .job-card .delete-job-btn, .job-card .duplicate-job-btn, .job-card .btn').forEach(el => {
        el.setAttribute('disabled', 'true');
        el.style.pointerEvents = 'none';
        el.style.opacity = '0.5';
    });
}

// ── Login form handler ───────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const loginForm      = document.getElementById('login-form');
    const loginError     = document.getElementById('login-error');
    const userBadge      = document.getElementById('user-badge');
    const userBadgeName  = document.getElementById('user-badge-name');
    const userBadgeRole  = document.getElementById('user-badge-role');
    const logoutBtn      = document.getElementById('logout-btn');

    // Check existing session
    const existingSession = getSession();
    if (existingSession?.token) {
        hideLLoginPage();
        renderUserBadge(existingSession.username, existingSession.role);
        applyRole(existingSession.role);
    } else {
        showLoginPage();
    }

    loginForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginError.textContent = '';
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;
        const submitBtn = loginForm.querySelector('button[type="submit"]');
        submitBtn.textContent = 'Signing in…';
        submitBtn.disabled = true;

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            const data = await res.json();
            if (!res.ok) {
                loginError.textContent = data.detail || 'Login failed';
                return;
            }
            saveSession({ token: data.token, username: data.username, role: data.role });
            hideLLoginPage();
            renderUserBadge(data.username, data.role);
            applyRole(data.role);
            // Trigger dashboard load
            loadDashboardData();
        } catch (err) {
            loginError.textContent = 'Network error — server unreachable';
        } finally {
            submitBtn.textContent = 'Sign In';
            submitBtn.disabled = false;
        }
    });

    logoutBtn?.addEventListener('click', () => {
        clearSession();
        showLoginPage();
        document.getElementById('login-username').value = '';
        document.getElementById('login-password').value = '';
        loginError.textContent = '';
    });

    function renderUserBadge(username, role) {
        if (userBadge) userBadge.classList.remove('hidden');
        const avatarEl = document.getElementById('user-avatar-initial');
        if (avatarEl) avatarEl.textContent = username.charAt(0).toUpperCase();
        if (userBadgeName) userBadgeName.textContent = username;
        if (userBadgeRole) userBadgeRole.textContent = role === 'admin' ? '⚡ Admin' : '👁 Viewer';
        if (userBadgeRole) userBadgeRole.style.color = role === 'admin' ? 'var(--accent)' : 'var(--warning)';
    }
});

document.addEventListener('DOMContentLoaded', () => {


    const navLinks = document.querySelectorAll('.nav-links li');
    const sections = document.querySelectorAll('.view-section');
    const headerTitle = document.querySelector('.topbar h2');

    const viewTitles = {
        'dashboard': 'Overview',
        'config': 'Configuration Management',
        'logs': 'System Console'
    };

    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const viewId = link.getAttribute('data-view');
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            headerTitle.textContent = viewTitles[viewId];
            sections.forEach(sec => sec.style.display = 'none');
            document.getElementById(`view-${viewId}`).style.display = 'block';
            if(viewId === 'dashboard') loadDashboardData();
            if(viewId === 'config') loadConfig();
            if(viewId === 'logs') loadLogs();
        });
    });


    // ── Transfers: filter state & pagination ─────────────────────────────────
    let transferPage    = 1;
    const PAGE_SIZE     = 20;
    let totalPages      = 1;

    function getFilters() {
        return {
            job_id:      document.getElementById('filter-job-id')?.value.trim()       || '',
            file_name:   document.getElementById('filter-file-name')?.value.trim()    || '',
            status:      document.getElementById('filter-status')?.value              || '',
            source_type: document.getElementById('filter-source-type')?.value         || '',
            dest_type:   document.getElementById('filter-dest-type')?.value           || '',
            date_from:   document.getElementById('filter-date-from')?.value           || '',
            date_to:     document.getElementById('filter-date-to')?.value             || '',
        };
    }

    async function loadTransfers(page = 1) {
        transferPage = page;
        const f = getFilters();
        const params = new URLSearchParams({ page, page_size: PAGE_SIZE });
        if (f.job_id)      params.set('job_id',      f.job_id);
        if (f.file_name)   params.set('file_name',   f.file_name);
        if (f.status)      params.set('status',      f.status);
        if (f.source_type) params.set('source_type', f.source_type);
        if (f.dest_type)   params.set('dest_type',   f.dest_type);
        if (f.date_from)   params.set('date_from',   f.date_from);
        if (f.date_to)     params.set('date_to',     f.date_to);

        try {
            const res  = await authFetch(`/transfers?${params}`);
            const data = await res.json();
            totalPages = data.pages || 1;
            populateTransfersTable(data.transfers || []);
            renderPagination(data.page, data.pages, data.total, data.page_size);
        } catch(e) {
            console.error('Failed to load transfers', e);
        }
    }

    function renderPagination(page, pages, total, pageSize) {
        const info      = document.getElementById('pagination-info');
        const numbers   = document.getElementById('page-numbers');
        const prevBtn   = document.getElementById('page-prev');
        const nextBtn   = document.getElementById('page-next');
        if (!info) return;

        const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
        const to   = Math.min(page * pageSize, total);
        info.textContent = total === 0
            ? 'No records found'
            : `Showing ${from}–${to} of ${total} record${total !== 1 ? 's' : ''}`;

        prevBtn.disabled = page <= 1;
        nextBtn.disabled = page >= pages;

        // Build page number buttons (show up to 7 slots with ellipsis)
        numbers.innerHTML = '';
        const makeBtn = (n) => {
            const b = document.createElement('button');
            b.className = 'page-num-btn' + (n === page ? ' active' : '');
            b.textContent = n;
            b.addEventListener('click', () => loadTransfers(n));
            return b;
        };
        const ellipsis = () => {
            const s = document.createElement('span');
            s.className = 'page-ellipsis';
            s.textContent = '…';
            return s;
        };

        if (pages <= 7) {
            for (let i = 1; i <= pages; i++) numbers.appendChild(makeBtn(i));
        } else {
            numbers.appendChild(makeBtn(1));
            if (page > 3) numbers.appendChild(ellipsis());
            const start = Math.max(2, page - 1);
            const end   = Math.min(pages - 1, page + 1);
            for (let i = start; i <= end; i++) numbers.appendChild(makeBtn(i));
            if (page < pages - 2) numbers.appendChild(ellipsis());
            numbers.appendChild(makeBtn(pages));
        }
    }

    // ── Stats-only auto-refresh (transfers have their own refresh) ────────────
    setInterval(async () => {
        if(document.getElementById('view-dashboard').style.display === 'none') return;
        try {
            const res  = await authFetch('/stats/summary');
            const data = await res.json();
            document.getElementById('stat-total-jobs').textContent = data.total_jobs.toLocaleString();
            document.getElementById('stat-success').textContent    = data.successful_transfers.toLocaleString();
            document.getElementById('stat-skipped').textContent    = data.duplicate_skips.toLocaleString();
            document.getElementById('stat-failed').textContent     = data.failed_transfers.toLocaleString();
        } catch(e) { /* silent */ }
    }, 5000);

    // Transfers auto-refresh (respects current filters & page)
    setInterval(() => {
        if(document.getElementById('view-dashboard').style.display !== 'none') loadTransfers(transferPage);
    }, 15000);

    async function loadDashboardData() {
        if(document.getElementById('view-dashboard').style.display === 'none') return;
        try {
            const res  = await authFetch('/stats/summary');
            const data = await res.json();
            document.getElementById('stat-total-jobs').textContent = data.total_jobs.toLocaleString();
            document.getElementById('stat-success').textContent    = data.successful_transfers.toLocaleString();
            document.getElementById('stat-skipped').textContent    = data.duplicate_skips.toLocaleString();
            document.getElementById('stat-failed').textContent     = data.failed_transfers.toLocaleString();
        } catch(e) {
            console.error('Failed to load dashboard stats', e);
        }
        loadTransfers(1);
    }

    // Filter controls
    document.getElementById('filter-search-btn')?.addEventListener('click', () => loadTransfers(1));
    document.getElementById('filter-clear-btn')?.addEventListener('click', () => {
        ['filter-job-id','filter-file-name','filter-status',
         'filter-source-type','filter-dest-type','filter-date-from','filter-date-to']
            .forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
        loadTransfers(1);
    });
    ['filter-job-id','filter-file-name'].forEach(id => {
        document.getElementById(id)?.addEventListener('keydown', e => {
            if (e.key === 'Enter') loadTransfers(1);
        });
    });
    document.getElementById('refresh-transfers-btn')?.addEventListener('click', () => loadTransfers(transferPage));
    document.getElementById('page-prev')?.addEventListener('click', () => loadTransfers(transferPage - 1));
    document.getElementById('page-next')?.addEventListener('click', () => loadTransfers(transferPage + 1));

    // ── Status label map ──────────────────────────────────────────────────────
    // Maps raw DB status values to user-friendly display labels.
    const STATUS_LABELS = {
        success:    'Sent',
        failed:     'Failed',
        pending:    'Pending',
        skipped:    'Skipped',
        uploaded:   'Sent (Unverified)',
        unverified: 'Sent (Unverified)',
    };

    function populateTransfersTable(transfers) {
        const tbody = document.getElementById('transfers-tbody');
        tbody.innerHTML = '';
        if (transfers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-secondary); padding: 2rem;">No records match your filters</td></tr>';
            return;
        }
        transfers.forEach(t => {
            const tr = document.createElement('tr');

            const srcBasename = t.source_path.split('/').pop() || t.source_path;
            const srcDisplay  = srcBasename.length > 28 ? '...' + srcBasename.slice(-25) : srcBasename;

            const destIsPath  = t.destination_path && t.destination_path.includes('/');
            const destBasename = destIsPath ? t.destination_path.split('/').pop() : t.destination_path;
            const destDisplay  = destBasename || t.destination_path || '—';

            const utcString = t.execution_time.replace(' ', 'T') + 'Z';
            const date = new Date(utcString).toLocaleString();
            tr.innerHTML = `
                <td><strong>${t.job_id}</strong></td>
                <td>${t.file_name}</td>
                <td><span class="badge ${t.transfer_status}">${STATUS_LABELS[t.transfer_status] || t.transfer_status}</span></td>
                <td style="color: var(--text-secondary); font-size: 0.875rem;">${date}</td>
                <td title="${t.source_path}"><span style="border: 1px solid var(--border); padding: 2px 6px; border-radius: 4px; font-size: 0.75rem;">${t.source_type}</span> ${srcDisplay}</td>
                <td title="${t.destination_path}"><span style="border: 1px solid var(--border); padding: 2px 6px; border-radius: 4px; font-size: 0.75rem;">${t.destination_type}</span> ${destDisplay}</td>
            `;
            tbody.appendChild(tr);
        });
    }


    let jobsData = []; // In-memory representation of jobs

    const connectorTypes = ['local', 'sftp', 'ftp', 's3', 'scp', 'hdfs'];
    // Connector types that take host/port/username/password, with their default port.
    const CONNECTION_DEFAULT_PORTS = { sftp: 22, ftp: 21, scp: 22 };
    const isFtpsEnabled = (conn) => String(conn?.tls) === 'true';
    // S3 connection keys (blank values fall back to AWS_* in .env, then the default AWS credential chain)
    const POST_TRANSFER_ACTIONS = [
        { value: 'none',   label: 'Keep source file' },
        { value: 'move',   label: 'Move to folder' },
        { value: 'delete', label: 'Delete source file' },
    ];
    const TIME_FILTER_MODES = [
        { value: 'last',   label: 'Created within the last…' },
        { value: 'before', label: 'Created before … ago' },
        { value: 'range',  label: 'Created within a date/time range' },
    ];
    const TIME_UNITS = ['minutes', 'hours', 'days'];
    const TIMESTAMP_SOURCES = [
        { value: 'created_or_modified', label: 'Creation time, else last-modified' },
        { value: 'created',             label: 'Creation time only (skip files without it)' },
        { value: 'modified',            label: 'Last-modified time' },
    ];

    // ISO datetime from /jobs -> value for <input type="datetime-local">, shown as wall time in `tz`
    const toDatetimeLocal = (value, tz) => {
        if (!value) return '';
        const s = String(value);
        if (!/([zZ]|[+-]\d\d:?\d\d)$/.test(s)) return s.replace(' ', 'T').slice(0, 19); // naive: already wall time in tz
        try {
            return new Intl.DateTimeFormat('sv-SE', {
                timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
            }).format(new Date(s)).replace(' ', 'T');
        } catch { return s.slice(0, 19); }
    };

    // Source "Time Filter" section
    const renderTimeFilter = (tf) => {
        const enabled = !!tf?.enabled;
        const mode = tf?.mode || 'last';
        const tz = tf?.timezone || 'UTC';
        return `
                    <div class="time-filter" style="margin-top: 16px;">
                        <div class="field-row">
                            <div class="field-group">
                                <label title="Only pull files whose timestamp falls inside the window; evaluated fresh on every run">Time Filter</label>
                                <div class="toggle-container">
                                    <button class="toggle ${enabled ? 'active' : ''}" data-field="source.time_filter.enabled"></button>
                                    <span style="font-size:0.8rem; color:var(--text-secondary);">${enabled ? 'Yes' : 'No'}</span>
                                </div>
                            </div>
                        </div>
                        <div class="time-filter-fields" style="display: ${enabled ? '' : 'none'};">
                            <div class="field-row" style="margin-top: 10px;">
                                <div class="field-group">
                                    <label>Filter Mode</label>
                                    <select data-field="source.time_filter.mode">
                                        ${TIME_FILTER_MODES.map(m => `<option value="${m.value}" ${mode === m.value ? 'selected' : ''}>${m.label}</option>`).join('')}
                                    </select>
                                </div>
                                <div class="field-group tf-relative" style="display: ${mode === 'range' ? 'none' : ''};">
                                    <label>Time Value</label>
                                    <input type="number" min="0" step="any" data-field="source.time_filter.value" value="${tf?.value ?? ''}" placeholder="e.g. 30">
                                </div>
                                <div class="field-group tf-relative" style="display: ${mode === 'range' ? 'none' : ''};">
                                    <label>Time Unit</label>
                                    <select data-field="source.time_filter.unit">
                                        ${TIME_UNITS.map(u => `<option value="${u}" ${(tf?.unit || 'minutes') === u ? 'selected' : ''}>${u[0].toUpperCase() + u.slice(1)}</option>`).join('')}
                                    </select>
                                </div>
                                <div class="field-group tf-range" style="display: ${mode === 'range' ? '' : 'none'};">
                                    <label>Start Date/Time</label>
                                    <input type="datetime-local" step="1" data-field="source.time_filter.start" value="${toDatetimeLocal(tf?.start, tz)}">
                                </div>
                                <div class="field-group tf-range" style="display: ${mode === 'range' ? '' : 'none'};">
                                    <label>End Date/Time</label>
                                    <input type="datetime-local" step="1" data-field="source.time_filter.end" value="${toDatetimeLocal(tf?.end, tz)}">
                                </div>
                            </div>
                            <div class="field-row" style="margin-top: 10px;">
                                <div class="field-group">
                                    <label title="Range start/end are read in this timezone; log lines show boundaries in it">Timezone</label>
                                    <input type="text" list="timezone-options" data-field="source.time_filter.timezone" value="${tz}" placeholder="UTC">
                                </div>
                                <div class="field-group">
                                    <label title="Many sources (SFTP, most FTP servers, Linux) only expose last-modified time">Compare Using</label>
                                    <select data-field="source.time_filter.timestamp">
                                        ${TIMESTAMP_SOURCES.map(t => `<option value="${t.value}" ${(tf?.timestamp || 'created_or_modified') === t.value ? 'selected' : ''}>${t.label}</option>`).join('')}
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>`;
    };

    // Shared <datalist> of IANA timezones for the Timezone inputs
    (() => {
        if (document.getElementById('timezone-options')) return;
        let zones;
        try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = ['UTC', 'Asia/Dhaka', 'Europe/London', 'America/New_York']; }
        const list = document.createElement('datalist');
        list.id = 'timezone-options';
        list.innerHTML = ['UTC', ...zones.filter(z => z !== 'UTC')].map(z => `<option value="${z}">`).join('');
        document.body.appendChild(list);
    })();

    // Returns an error message for an enabled time filter, or null if valid
    const validateTimeFilter = (tf) => {
        if (!tf || !tf.enabled) return null;
        try { new Intl.DateTimeFormat('en', { timeZone: tf.timezone }); } catch { return `"${tf.timezone}" is not a valid timezone (e.g. UTC, Asia/Dhaka)`; }
        if (tf.mode === 'range') {
            if (!tf.start || !tf.end) return 'set both Start and End Date/Time';
            const norm = v => (v.length === 16 ? `${v}:00` : v);
            if (norm(tf.start) > norm(tf.end)) return 'Start Date/Time must be earlier than End Date/Time';
        } else if (!(tf.value > 0)) {
            return 'Time Value must be a number greater than 0';
        }
        return null;
    };

    const S3_CONNECTION_FIELDS = ['region', 'access_key', 'secret_key', 'endpoint_url'];

    // S3 settings row, shown when the side's type is s3. `side` is 'source' or 'destination'.
    const renderS3Fields = (side, cfg) => `
                    <div class="field-row s3-fields ${side}-s3-fields" style="margin-top: 10px; display: ${cfg?.type === 's3' ? 'grid' : 'none'};">
                        <div class="field-group">
                            <label>Bucket</label>
                            <input type="text" data-field="${side}.bucket" value="${cfg?.bucket || ''}" placeholder="my-bucket">
                        </div>
                        <div class="field-group">
                            <label>Region</label>
                            <input type="text" data-field="${side}.connection.region" value="${cfg?.connection?.region || ''}" placeholder="from .env if blank">
                        </div>
                        <div class="field-group">
                            <label>Access Key</label>
                            <input type="text" data-field="${side}.connection.access_key" value="${cfg?.connection?.access_key || ''}" placeholder="from .env / IAM if blank">
                        </div>
                        <div class="field-group">
                            <label>Secret Key</label>
                            <input type="password" data-field="${side}.connection.secret_key" value="${cfg?.connection?.secret_key || ''}" placeholder="from .env / IAM if blank">
                        </div>
                        <div class="field-group">
                            <label>Endpoint URL</label>
                            <input type="text" data-field="${side}.connection.endpoint_url" value="${cfg?.connection?.endpoint_url || ''}" placeholder="optional, e.g. MinIO">
                        </div>
                        ${side === 'source' ? `
                        <div class="field-group">
                            <label title="Also pull files in folders below Path (e.g. RDS exports' numbered part folders); subfolders are kept at the destination">Include Subfolders</label>
                            <div class="toggle-container">
                                <button class="toggle ${cfg?.recursive ? 'active' : ''}" data-field="source.recursive"></button>
                                <span style="font-size:0.8rem; color:var(--text-secondary);">${cfg?.recursive ? 'Yes' : 'No'}</span>
                            </div>
                        </div>` : ''}
                    </div>`;

    // Connection block as YAML lines (secrets quoted)
    const connectionToYaml = (conn) => Object.entries(conn)
        .map(([k, v]) => `        ${k}: ${/password|secret/.test(k) ? `"${v}"` : v}\n`)
        .join('');
    const verificationMethods = ['size_match', 'file_exists', 'checksum_match'];
    // Run outcomes that can trigger an alert (also the alert 'type')
    const ALERT_LEVELS = [
        { value: 'success', label: '✅ Success' },
        { value: 'warning', label: '⚠️ Warning' },
        { value: 'error',   label: '❌ Error' },
        { value: 'info',    label: 'ℹ️ Nothing new' },
    ];
    const DEFAULT_NOTIFY_ON = ['success', 'warning', 'error'];

    // Processing step definitions: value sent to backend, label shown in UI, tooltip description.
    // Escape a value for use inside a double-quoted HTML attribute (e.g. JSON in data-*)
    const escapeAttr = (v) => String(v)
        .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Destination types that can run a post-upload script (over SSH, or locally)
    const SCRIPT_DESTINATIONS = ['sftp', 'scp', 'local'];

    const PROCESSING_STEPS = [
        { value: 'compress',     label: 'GZ Compress',   desc: 'Compress file with gzip (.gz)' },
        { value: 'decompress',   label: 'GZ Decompress', desc: 'Decompress a .gz gzip file' },
        { value: 'zip',          label: 'ZIP Archive',   desc: 'Package file into a .zip archive' },
        { value: 'compress_bz2', label: 'BZ2 Compress',  desc: 'Compress file with bzip2 (.bz2)' },
        { value: 'rename',       label: 'Prefix Rename', desc: 'Prepend job-id prefix to filename' },
        { value: 'timestamp',    label: 'Timestamp',     desc: 'Prepend YYYYMMDD_ date to filename' },
        { value: 'bash_script',  label: '⚙️ Custom Script', desc: 'Paste a bash script — receives file path as $1' },
    ];

    async function loadConfig() {
        try {
            const res = await authFetch('/jobs');
            if (res.ok) {
                const data = await res.json();
                jobsData = data.jobs || [];
                renderJobCards();
            }
        } catch(e) {
            console.error(e);
        }
    }

    function renderJobCards() {
        const container = document.getElementById('jobs-list');
        container.innerHTML = '';
        if (jobsData.length === 0) {
            container.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: 3rem;">No jobs configured. Click <strong>+ Add Job</strong> to create one.</p>';
            return;
        }
        jobsData.forEach((job, index) => {
            container.appendChild(createJobCard(job, index));
        });
        lockCardsForViewer(); // disable controls if viewer role
    }

    function createJobCard(job, index) {
        const card = document.createElement('div');
        card.className = 'job-card';
        card.dataset.index = index;

        const enabledClass = job.enabled ? 'on' : 'off';
        const enabledText = job.enabled ? 'Enabled' : 'Disabled';

        card.innerHTML = `
            <div class="job-card-header">
                <div class="job-card-title">
                    <h4>${job.job_id || 'new_job'}</h4>
                    <span class="job-enabled-badge ${enabledClass}">${enabledText}</span>
                    <span style="color: var(--text-secondary); font-size: 0.8rem;">⏱ ${job.schedule || ''}</span>
                </div>
                <div class="job-card-actions">
                    <button class="btn-icon duplicate-job-btn" title="Duplicate Job">⧉</button>
                    <button class="btn-icon delete-job-btn" title="Delete Job">🗑</button>
                    <span class="chevron">▼</span>
                </div>
            </div>
            <div class="job-card-body">
                <!-- General -->
                <div class="field-section">
                    <div class="field-section-title">General</div>
                    <div class="field-row">
                        <div class="field-group">
                            <label>Job ID</label>
                            <input type="text" data-field="job_id" value="${job.job_id || ''}">
                        </div>
                        <div class="field-group">
                            <label>Cron Schedule</label>
                            <input type="text" data-field="schedule" value="${job.schedule || ''}" placeholder="*/5 * * * *">
                        </div>
                        <div class="field-group">
                            <label title="Which day %Y-%m-%d in paths means — e.g. Asia/Dhaka so the date flips at local midnight">Path Timezone</label>
                            <input type="text" list="timezone-options" data-field="path_timezone" value="${escapeAttr(job.path_timezone || 'UTC')}" placeholder="UTC">
                        </div>
                        <div class="field-group">
                            <label>Enabled</label>
                            <div class="toggle-container">
                                <button class="toggle ${job.enabled ? 'active' : ''}" data-field="enabled"></button>
                                <span style="font-size:0.8rem; color:var(--text-secondary);">${job.enabled ? 'Yes' : 'No'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Source -->
                <div class="field-section">
                    <div class="field-section-title">Source</div>
                    <div class="field-row">
                        <div class="field-group">
                            <label>Type</label>
                            <select data-field="source.type">
                                ${connectorTypes.map(t => `<option value="${t}" ${(job.source?.type === t) ? 'selected' : ''}>${t.toUpperCase()}</option>`).join('')}
                            </select>
                        </div>
                        <div class="field-group">
                            <label>Path</label>
                            <input type="text" data-field="source.path" value="${escapeAttr(job.source?.path || '')}" placeholder="%Y-%m-%d/export-%Y-%m-%d/">
                            <small style="color:var(--text-secondary);font-size:0.72rem;margin-top:3px;display:block;">Dates: <code>%Y-%m-%d</code> = today in the job's Path Timezone</small>
                        </div>
                        <div class="field-group">
                            <label title="Glob: *.csv | Regex: re:^report_\\d+\\.csv$">File Pattern</label>
                            <input type="text" data-field="source.file_pattern" value="${job.source?.file_pattern || ''}" placeholder="*.csv  or  re:^report_\\d+\\.csv$" title="Glob pattern (e.g. *.csv) or regex with re: prefix (e.g. re:^report_\\d{4}\\.csv$)">
                            <small style="color:var(--text-secondary);font-size:0.72rem;margin-top:3px;display:block;">Glob: <code>*.csv</code> &nbsp;|&nbsp; Regex: <code>re:^report_\\d+\\.log$</code></small>
                        </div>
                        <div class="field-group">
                            <label>Config Ref</label>
                            <input type="text" data-field="source.config_ref" value="${job.source?.config_ref || ''}" placeholder="optional">
                        </div>
                    </div>
                    <div class="field-row conn-fields source-conn-fields" style="margin-top: 10px; display: ${CONNECTION_DEFAULT_PORTS[job.source?.type] ? 'grid' : 'none'};">
                        <div class="field-group">
                            <label>Host</label>
                            <input type="text" data-field="source.connection.host" value="${job.source?.connection?.host || ''}" placeholder="files.example.com">
                        </div>
                        <div class="field-group">
                            <label>Port</label>
                            <input type="number" data-field="source.connection.port" value="${job.source?.connection?.port || CONNECTION_DEFAULT_PORTS[job.source?.type] || 22}">
                        </div>
                        <div class="field-group ftp-only" style="display: ${job.source?.type === 'ftp' ? '' : 'none'};">
                            <label>Encryption</label>
                            <select data-field="source.connection.tls">
                                <option value="false">None (plain FTP)</option>
                                <option value="true" ${isFtpsEnabled(job.source?.connection) ? 'selected' : ''}>FTPS (explicit TLS)</option>
                            </select>
                        </div>
                        <div class="field-group">
                            <label>Username</label>
                            <input type="text" data-field="source.connection.username" value="${job.source?.connection?.username || ''}">
                        </div>
                        <div class="field-group">
                            <label>Password</label>
                            <input type="password" data-field="source.connection.password" value="${job.source?.connection?.password || ''}">
                        </div>
                    </div>
                    ${renderS3Fields('source', job.source)}
                    <div class="field-row" style="margin-top: 10px;">
                        <div class="field-group">
                            <label title="Applied only after the file is uploaded and verified">After Transfer</label>
                            <select data-field="source.post_transfer_action">
                                ${POST_TRANSFER_ACTIONS.map(a => `<option value="${a.value}" ${(job.source?.post_transfer_action || 'none') === a.value ? 'selected' : ''}>${a.label}</option>`).join('')}
                            </select>
                        </div>
                        <div class="field-group move-to-field" style="display: ${job.source?.post_transfer_action === 'move' ? '' : 'none'};">
                            <label>Move To</label>
                            <input type="text" data-field="source.move_to" value="${job.source?.move_to || ''}" placeholder="/outgoing/sent">
                            <small style="color:var(--text-secondary);font-size:0.72rem;margin-top:3px;display:block;">Folder on the source; created if missing</small>
                        </div>
                    </div>
                    ${renderTimeFilter(job.source?.time_filter)}
                </div>

                <!-- Destination -->
                <div class="field-section">
                    <div class="field-section-title">Destination</div>
                    <div class="field-row">
                        <div class="field-group">
                            <label>Type</label>
                            <select data-field="destination.type">
                                ${connectorTypes.map(t => `<option value="${t}" ${(job.destination?.type === t) ? 'selected' : ''}>${t.toUpperCase()}</option>`).join('')}
                            </select>
                        </div>
                        <div class="field-group">
                            <label>Path</label>
                            <input type="text" data-field="destination.path" value="${escapeAttr(job.destination?.path || '')}">
                            <small style="color:var(--text-secondary);font-size:0.72rem;margin-top:3px;display:block;">Dates: <code>%Y-%m-%d</code> = today in the job's Path Timezone</small>
                        </div>
                        <div class="field-group">
                            <label>Config Ref</label>
                            <input type="text" data-field="destination.config_ref" value="${job.destination?.config_ref || ''}" placeholder="optional">
                        </div>
                    </div>
                    <div class="field-row conn-fields destination-conn-fields" style="margin-top: 10px; display: ${CONNECTION_DEFAULT_PORTS[job.destination?.type] ? 'grid' : 'none'};">
                        <div class="field-group">
                            <label>Host</label>
                            <input type="text" data-field="destination.connection.host" value="${job.destination?.connection?.host || ''}" placeholder="files.example.com">
                        </div>
                        <div class="field-group">
                            <label>Port</label>
                            <input type="number" data-field="destination.connection.port" value="${job.destination?.connection?.port || CONNECTION_DEFAULT_PORTS[job.destination?.type] || 22}">
                        </div>
                        <div class="field-group ftp-only" style="display: ${job.destination?.type === 'ftp' ? '' : 'none'};">
                            <label>Encryption</label>
                            <select data-field="destination.connection.tls">
                                <option value="false">None (plain FTP)</option>
                                <option value="true" ${isFtpsEnabled(job.destination?.connection) ? 'selected' : ''}>FTPS (explicit TLS)</option>
                            </select>
                        </div>
                        <div class="field-group">
                            <label>Username</label>
                            <input type="text" data-field="destination.connection.username" value="${job.destination?.connection?.username || ''}">
                        </div>
                        <div class="field-group">
                            <label>Password</label>
                            <input type="password" data-field="destination.connection.password" value="${job.destination?.connection?.password || ''}">
                        </div>
                    </div>
                    ${renderS3Fields('destination', job.destination)}
                    <div class="field-row dest-script-field" style="margin-top: 10px; display: ${SCRIPT_DESTINATIONS.includes(job.destination?.type) ? 'grid' : 'none'};">
                        <div class="field-group">
                            <label title="Runs on the destination server after each verified upload: bash &lt;script&gt; &lt;uploaded file&gt;">Run Script After Upload</label>
                            <input type="text" data-field="destination.post_upload_script" value="${escapeAttr(job.destination?.post_upload_script || '')}" placeholder="/home/user/scripts/unzip_archive.sh (optional)">
                            <small style="color:var(--text-secondary);font-size:0.72rem;margin-top:3px;display:block;">Path on the destination server &bull; <code>$1</code> = uploaded file &bull; runs after verification</small>
                        </div>
                    </div>
                </div>

                <!-- Processing -->
                <div class="field-section">
                    <div class="field-section-title">Processing</div>
                    <div class="field-row">
                        <div class="field-group">
                            <label>Enabled</label>
                            <div class="toggle-container">
                                <button class="toggle ${job.processing?.enabled ? 'active' : ''}" data-field="processing.enabled"></button>
                                <span style="font-size:0.8rem; color:var(--text-secondary);">${job.processing?.enabled ? 'Yes' : 'No'}</span>
                            </div>
                        </div>
                    </div>

                    <div class="field-group" style="margin-top:16px;">
                        <label>Pipeline Steps <span style="font-size:0.72rem;color:var(--text-secondary);font-weight:400;">&mdash; click to toggle, order matters</span></label>
                        <div class="step-pill-selector"
                             data-field="processing.steps"
                             data-selected="${escapeAttr(JSON.stringify((job.processing?.steps || []).filter(s => !s.startsWith('bash_script:'))))}"
                             data-bash-active="${(job.processing?.steps || []).some(s => s.startsWith('bash_script:'))}"
                             data-bash-path="${escapeAttr((job.processing?.steps || []).find(s => s.startsWith('bash_script:'))?.replace('bash_script:', '') || '')}">
                            ${PROCESSING_STEPS.map(s => `
                                <button type="button" class="step-pill ${
                                    s.value === 'bash_script'
                                        ? (job.processing?.steps || []).some(st => st.startsWith('bash_script:')) ? 'active' : ''
                                        : (job.processing?.steps || []).includes(s.value) ? 'active' : ''
                                }" data-step="${s.value}" title="${s.desc}">${s.label}</button>
                            `).join('')}
                        </div>
                        <div class="step-order-preview"></div>
                    </div>

                    <!-- Script path: only shown when Custom Script is active -->
                    <div class="bash-path-field field-group ${(job.processing?.steps || []).some(s => s.startsWith('bash_script:')) ? '' : 'hidden'}" style="margin-top:12px;">
                        <label>Script Path <span style="font-size:0.72rem;color:var(--text-secondary);font-weight:400;">&mdash; absolute path <strong>on the FileFlow server</strong>, runs before upload &bull; <code>$1</code> = file &bull; print new path to stdout to chain &bull; for a script on the destination server use <em>Run Script After Upload</em> under Destination</span></label>
                        <input type="text" class="script-path-input"
                            value="${escapeAttr((job.processing?.steps || []).find(s => s.startsWith('bash_script:'))?.replace('bash_script:', '') || '')}"
                            placeholder="/path/to/my_script.sh">
                    </div>
                </div>

                <!-- Backup -->
                <div class="field-section">
                    <div class="field-section-title">Backup</div>
                    <div class="field-row">
                        <div class="field-group">
                            <label>Enabled</label>
                            <div class="toggle-container">
                                <button class="toggle ${job.backup?.enabled ? 'active' : ''}" data-field="backup.enabled"></button>
                                <span style="font-size:0.8rem; color:var(--text-secondary);">${job.backup?.enabled ? 'Yes' : 'No'}</span>
                            </div>
                        </div>
                        <div class="field-group">
                            <label>Location</label>
                            <input type="text" data-field="backup.location" value="${job.backup?.location || ''}" placeholder="backups/local">
                        </div>
                        <div class="field-group">
                            <label>Retention (days)</label>
                            <input type="number" data-field="backup.retention_days" value="${job.backup?.retention_days || ''}">
                        </div>
                    </div>
                </div>

                <!-- Verification -->
                <div class="field-section">
                    <div class="field-section-title">Verification</div>
                    <div class="field-row">
                        <div class="field-group">
                            <label>Method</label>
                            <select data-field="verification.method">
                                ${verificationMethods.map(m => `<option value="${m}" ${(job.verification?.method === m) ? 'selected' : ''}>${m.replace('_', ' ').toUpperCase()}</option>`).join('')}
                            </select>
                        </div>
                    </div>
                </div>
                <!-- Notifications -->
                <div class="field-section">
                    <div class="field-section-title">Notifications <span style="font-size:0.72rem;color:var(--text-secondary);font-weight:400;text-transform:none;letter-spacing:0;">&mdash; one alert per run, with the counts and any failed files</span></div>
                    <div class="field-row">
                        <div class="field-group" style="grid-column: 1 / -1;">
                            <label>Notify On</label>
                            <div style="display:flex; flex-wrap:wrap; gap:16px; font-size:0.85rem;">
                                ${ALERT_LEVELS.map(l => `<label style="display:flex;align-items:center;gap:6px;font-weight:400;cursor:pointer;">
                                    <input type="checkbox" class="notify-on" value="${l.value}" ${(job.notifications?.notify_on || DEFAULT_NOTIFY_ON).includes(l.value) ? 'checked' : ''}> ${l.label}</label>`).join('')}
                            </div>
                        </div>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label>Slack</label>
                            <div class="toggle-container">
                                <button class="toggle ${job.notifications?.slack?.enabled ? 'active' : ''}" data-field="notifications.slack.enabled"></button>
                                <span style="font-size:0.8rem; color:var(--text-secondary);">${job.notifications?.slack?.enabled ? 'Yes' : 'No'}</span>
                            </div>
                        </div>
                        <div class="field-group">
                            <label>Slack Channel</label>
                            <input type="text" data-field="notifications.slack.channel" value="${escapeAttr(job.notifications?.slack?.channel || '')}" placeholder="important-alert">
                        </div>
                        <div class="field-group">
                            <label>Slack Alert URL <span style="font-size:0.72rem;color:var(--text-secondary);font-weight:400;">(blank = server default)</span></label>
                            <input type="text" data-field="notifications.slack.url" value="${escapeAttr(job.notifications?.slack?.url || '')}" placeholder="http://localhost:5005/alert">
                        </div>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label>Email</label>
                            <div class="toggle-container">
                                <button class="toggle ${job.notifications?.email?.enabled ? 'active' : ''}" data-field="notifications.email.enabled"></button>
                                <span style="font-size:0.8rem; color:var(--text-secondary);">${job.notifications?.email?.enabled ? 'Yes' : 'No'}</span>
                            </div>
                        </div>
                        <div class="field-group">
                            <label>Email To <span style="font-size:0.72rem;color:var(--text-secondary);font-weight:400;">(comma-separated)</span></label>
                            <input type="text" data-field="notifications.email.to" value="${escapeAttr((job.notifications?.email?.to || []).join(', '))}" placeholder="imran, sde.team">
                        </div>
                        <div class="field-group">
                            <label>Email Subject <span style="font-size:0.72rem;color:var(--text-secondary);font-weight:400;">({job_id}, {status})</span></label>
                            <input type="text" data-field="notifications.email.subject" value="${escapeAttr(job.notifications?.email?.subject || '')}" placeholder="[FileFlow] {job_id}: {status}">
                        </div>
                        <div class="field-group">
                            <label>Email Alert URL <span style="font-size:0.72rem;color:var(--text-secondary);font-weight:400;">(blank = server default)</span></label>
                            <input type="text" data-field="notifications.email.url" value="${escapeAttr(job.notifications?.email?.url || '')}" placeholder="http://localhost:5006/alert/email">
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Show "Move To" only for the move action
        card.querySelector('select[data-field="source.post_transfer_action"]').addEventListener('change', (e) => {
            card.querySelector('.move-to-field').style.display = e.target.value === 'move' ? '' : 'none';
        });

        // Toggle expand/collapse
        card.querySelector('.job-card-header').addEventListener('click', (e) => {
            if (e.target.closest('.delete-job-btn, .duplicate-job-btn')) return;
            card.classList.toggle('expanded');
        });

        // Toggle connection fields (SFTP/FTP/SCP host row, S3 row) visibility based on Type
        ['source', 'destination'].forEach(side => {
            card.querySelector(`select[data-field="${side}.type"]`).addEventListener('change', (e) => {
                const type = e.target.value;
                card.querySelector(`.${side}-s3-fields`).style.display = type === 's3' ? 'grid' : 'none';
                if (side === 'destination') {
                    card.querySelector('.dest-script-field').style.display = SCRIPT_DESTINATIONS.includes(type) ? 'grid' : 'none';
                }
                const row = card.querySelector(`.${side}-conn-fields`);
                row.style.display = CONNECTION_DEFAULT_PORTS[type] ? 'grid' : 'none';
                row.querySelector('.ftp-only').style.display = type === 'ftp' ? '' : 'none';
                // Swap the port to the new type's default unless the user set a custom one
                const portInput = row.querySelector(`[data-field="${side}.connection.port"]`);
                const defaults = Object.values(CONNECTION_DEFAULT_PORTS).map(String);
                if (CONNECTION_DEFAULT_PORTS[type] && defaults.includes(portInput.value)) {
                    portInput.value = CONNECTION_DEFAULT_PORTS[type];
                }
            });
        });

        // Duplicate button: copies the card as currently edited (unsaved changes included)
        card.querySelector('.duplicate-job-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            duplicateJob(index);
        });

        // Delete button
        card.querySelector('.delete-job-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm(`Delete job "${job.job_id}"?`)) {
                jobsData = collectJobsFromUI(); // keep unsaved edits in the other cards
                jobsData.splice(index, 1);
                renderJobCards();
            }
        });

        // Toggle switches
        card.querySelectorAll('.toggle').forEach(toggle => {
            toggle.addEventListener('click', (e) => {
                e.preventDefault();
                toggle.classList.toggle('active');
                const label = toggle.parentElement.querySelector('span');
                label.textContent = toggle.classList.contains('active') ? 'Yes' : 'No';
            });
        });

        // Time filter: show fields when enabled (after the generic toggle handler above has flipped it),
        // and relative vs range inputs by mode
        card.querySelector('[data-field="source.time_filter.enabled"]').addEventListener('click', (e) => {
            card.querySelector('.time-filter-fields').style.display = e.currentTarget.classList.contains('active') ? '' : 'none';
        });
        card.querySelector('select[data-field="source.time_filter.mode"]').addEventListener('change', (e) => {
            const isRange = e.target.value === 'range';
            card.querySelectorAll('.tf-relative').forEach(el => { el.style.display = isRange ? 'none' : ''; });
            card.querySelectorAll('.tf-range').forEach(el => { el.style.display = isRange ? '' : 'none'; });
        });

        // Processing step pill selector
        const pillSelector  = card.querySelector('.step-pill-selector');
        const orderPreview  = card.querySelector('.step-order-preview');
        const bashPathField = card.querySelector('.bash-path-field');
        const scriptPathInput = card.querySelector('.script-path-input');

        function syncPillState() {
            const selected  = JSON.parse(pillSelector.dataset.selected || '[]');
            const bashActive = pillSelector.dataset.bashActive === 'true';

            pillSelector.querySelectorAll('.step-pill').forEach(pill => {
                const isActive = pill.dataset.step === 'bash_script'
                    ? bashActive
                    : selected.includes(pill.dataset.step);
                pill.classList.toggle('active', isActive);
            });

            // Show/hide script path input
            if (bashPathField) bashPathField.classList.toggle('hidden', !bashActive);

            // Order preview
            const allSteps = [...selected, ...(bashActive ? ['bash_script'] : [])];
            if (allSteps.length > 0) {
                orderPreview.innerHTML = allSteps.map((s, i) =>
                    `<span class="order-step">${i + 1}. <strong>${s === 'bash_script' ? '&#x2699;&#xFE0F;&nbsp;script' : s}</strong>${i < allSteps.length - 1 ? ' &rarr; ' : ''}</span>`
                ).join('');
            } else {
                orderPreview.innerHTML = '<span class="order-step muted">No steps — file sent as-is</span>';
            }
        }

        pillSelector.querySelectorAll('.step-pill').forEach(pill => {
            pill.addEventListener('click', () => {
                const step = pill.dataset.step;
                if (step === 'bash_script') {
                    pillSelector.dataset.bashActive = String(pillSelector.dataset.bashActive !== 'true');
                } else {
                    let sel = JSON.parse(pillSelector.dataset.selected || '[]');
                    sel = sel.includes(step) ? sel.filter(s => s !== step) : [...sel, step];
                    pillSelector.dataset.selected = JSON.stringify(sel);
                }
                syncPillState();
                // Steps only run when Processing is enabled — switch it on when a step is picked
                const enabledToggle = card.querySelector('[data-field="processing.enabled"]');
                if (pill.classList.contains('active') && !enabledToggle.classList.contains('active')) {
                    enabledToggle.classList.add('active');
                    enabledToggle.parentElement.querySelector('span').textContent = 'Yes';
                }
            });
        });

        // Live-sync bash path into data attribute
        if (scriptPathInput) {
            scriptPathInput.addEventListener('input', () => {
                pillSelector.dataset.bashPath = scriptPathInput.value.trim();
            });
        }

        syncPillState();
        return card;
    }

    // Collect all form data from the rendered cards into a YAML-compatible structure
    function collectJobsFromUI() {
        const cards = document.querySelectorAll('.job-card');
        const jobs = [];
        cards.forEach(card => {
            const getValue = (field) => {
                const el = card.querySelector(`[data-field="${field}"]`);
                if (!el) return '';
                if (el.classList.contains('toggle')) return el.classList.contains('active');
                return el.value.trim();
            };

            // Connection block for types that need one (SFTP/FTP/SCP/S3), else null
            const getConnection = (side) => {
                const type = getValue(`${side}.type`);
                if (type === 's3') {
                    return Object.fromEntries(S3_CONNECTION_FIELDS.map(k => [k, getValue(`${side}.connection.${k}`)]));
                }
                if (!CONNECTION_DEFAULT_PORTS[type]) return null;
                return {
                    host: getValue(`${side}.connection.host`),
                    port: parseInt(getValue(`${side}.connection.port`)) || CONNECTION_DEFAULT_PORTS[type],
                    username: getValue(`${side}.connection.username`),
                    password: getValue(`${side}.connection.password`),
                    tls: type === 'ftp' && getValue(`${side}.connection.tls`) === 'true'
                };
            };

            // Time filter block; kept while disabled if it has settings, so toggling off doesn't lose them
            const getTimeFilter = () => {
                const f = (k) => getValue(`source.time_filter.${k}`);
                const mode = f('mode') || 'last';
                const tf = {
                    enabled: f('enabled') === true,
                    mode,
                    value: mode !== 'range' && f('value') !== '' ? Number(f('value')) : null,
                    unit: mode !== 'range' ? f('unit') : null,
                    start: mode === 'range' ? (f('start') || null) : null,
                    end: mode === 'range' ? (f('end') || null) : null,
                    timezone: f('timezone') || 'UTC',
                    timestamp: f('timestamp') || 'created_or_modified',
                };
                if (!tf.enabled && tf.value === null && !tf.start && !tf.end) return null;
                return tf;
            };

            // Notifications block; kept while switched off if anything is filled in
            const getNotifications = () => {
                const n = (k) => getValue(`notifications.${k}`);
                const notifyOn = [...card.querySelectorAll('.notify-on:checked')].map(c => c.value);
                const slack = { enabled: n('slack.enabled') === true, channel: n('slack.channel') || null, url: n('slack.url') || null };
                const email = {
                    enabled: n('email.enabled') === true,
                    to: n('email.to').split(',').map(t => t.trim()).filter(Boolean),
                    subject: n('email.subject') || null,
                    url: n('email.url') || null,
                };
                const slackUsed = slack.enabled || slack.channel || slack.url;
                const emailUsed = email.enabled || email.to.length || email.subject || email.url;
                if (!slackUsed && !emailUsed) return null;
                return { notify_on: notifyOn, slack: slackUsed ? slack : null, email: emailUsed ? email : null };
            };

            // Steps: regular pills from data-selected + bash_script:path if active
            const pillSel    = card.querySelector('[data-field="processing.steps"]');
            const regularSteps = pillSel ? JSON.parse(pillSel.dataset.selected || '[]') : [];
            const bashActive   = pillSel?.dataset.bashActive === 'true';
            const bashPath     = card.querySelector('.script-path-input')?.value.trim() || '';
            const steps = bashActive && bashPath
                ? [...regularSteps, `bash_script:${bashPath}`]
                : [...regularSteps];
            const retDays = getValue('backup.retention_days');

            const job = {
                job_id: getValue('job_id'),
                enabled: getValue('enabled'),
                schedule: getValue('schedule'),
                path_timezone: getValue('path_timezone') || 'UTC',
                source: {
                    type: getValue('source.type'),
                    path: getValue('source.path'),
                    file_pattern: getValue('source.file_pattern') || null,
                    bucket: getValue('source.type') === 's3' ? (getValue('source.bucket') || null) : null,
                    recursive: getValue('source.type') === 's3' && getValue('source.recursive') === true ? true : null,
                    config_ref: getValue('source.config_ref') || null,
                    connection: getConnection('source'),
                    post_transfer_action: getValue('source.post_transfer_action') || 'none',
                    move_to: getValue('source.post_transfer_action') === 'move' ? (getValue('source.move_to') || null) : null,
                    time_filter: getTimeFilter()
                },
                destination: {
                    type: getValue('destination.type'),
                    path: getValue('destination.path'),
                    bucket: getValue('destination.type') === 's3' ? (getValue('destination.bucket') || null) : null,
                    config_ref: getValue('destination.config_ref') || null,
                    connection: getConnection('destination'),
                    post_upload_script: SCRIPT_DESTINATIONS.includes(getValue('destination.type'))
                        ? (getValue('destination.post_upload_script') || null) : null
                },
                processing: {
                    enabled: getValue('processing.enabled'),
                    steps: steps,
                },
                backup: {
                    enabled: getValue('backup.enabled'),
                    location: getValue('backup.location') || null,
                    retention_days: retDays ? parseInt(retDays) : null,
                },
                verification: {
                    method: getValue('verification.method'),
                },
                notifications: getNotifications(),
            };
            if (!job.notifications) delete job.notifications;

            // Clean nulls
            Object.keys(job.source).forEach(k => { if (job.source[k] === null) delete job.source[k]; });
            Object.keys(job.destination).forEach(k => { if (job.destination[k] === null) delete job.destination[k]; });
            if (job.source.connection) {
                Object.keys(job.source.connection).forEach(k => { if (!job.source.connection[k]) delete job.source.connection[k]; });
                if (Object.keys(job.source.connection).length === 0) delete job.source.connection;
            }
            if (job.destination.connection) {
                Object.keys(job.destination.connection).forEach(k => { if (!job.destination.connection[k]) delete job.destination.connection[k]; });
                if (Object.keys(job.destination.connection).length === 0) delete job.destination.connection;
            }
            if (!job.backup.location) delete job.backup.location;
            if (!job.backup.retention_days) delete job.backup.retention_days;

            jobs.push(job);
        });
        return jobs;
    }

    // Convert jobs to YAML manually (simple approach)
    function jobsToYaml(jobs) {
        let yaml = 'jobs:\n';
        jobs.forEach(job => {
            yaml += `  - job_id: ${job.job_id}\n`;
            yaml += `    enabled: ${job.enabled}\n`;
            yaml += `    schedule: "${job.schedule}"\n`;
            if (job.path_timezone && job.path_timezone !== 'UTC') yaml += `    path_timezone: "${job.path_timezone}"\n`;
            yaml += `\n`;
            yaml += `    source:\n`;
            yaml += `      type: ${job.source.type}\n`;
            yaml += `      path: ${JSON.stringify(job.source.path)}\n`;
            if (job.source.file_pattern) yaml += `      file_pattern: "${job.source.file_pattern}"\n`;
            if (job.source.bucket) yaml += `      bucket: ${job.source.bucket}\n`;
            if (job.source.recursive) yaml += `      recursive: true\n`;
            if (job.source.config_ref) yaml += `      config_ref: ${job.source.config_ref}\n`;
            if (job.source.post_transfer_action !== 'none') yaml += `      post_transfer_action: ${job.source.post_transfer_action}\n`;
            if (job.source.move_to) yaml += `      move_to: ${JSON.stringify(job.source.move_to)}\n`;
            if (job.source.time_filter) {
                const tf = job.source.time_filter;
                yaml += `      time_filter:\n`;
                yaml += `        enabled: ${tf.enabled}\n`;
                yaml += `        mode: ${tf.mode}\n`;
                if (tf.value !== null) yaml += `        value: ${tf.value}\n`;
                if (tf.unit) yaml += `        unit: ${tf.unit}\n`;
                if (tf.start) yaml += `        start: "${tf.start}"\n`;
                if (tf.end) yaml += `        end: "${tf.end}"\n`;
                yaml += `        timezone: "${tf.timezone}"\n`;
                yaml += `        timestamp: ${tf.timestamp}\n`;
            }
            if (job.source.connection) {
                yaml += `      connection:\n`;
                yaml += connectionToYaml(job.source.connection);
            }
            yaml += `\n`;
            yaml += `    destination:\n`;
            yaml += `      type: ${job.destination.type}\n`;
            yaml += `      path: ${JSON.stringify(job.destination.path)}\n`;
            if (job.destination.bucket) yaml += `      bucket: ${job.destination.bucket}\n`;
            if (job.destination.config_ref) yaml += `      config_ref: ${job.destination.config_ref}\n`;
            if (job.destination.post_upload_script) yaml += `      post_upload_script: "${job.destination.post_upload_script}"\n`;
            if (job.destination.connection) {
                yaml += `      connection:\n`;
                yaml += connectionToYaml(job.destination.connection);
            }
            yaml += `\n`;
            yaml += `    processing:\n`;
            yaml += `      enabled: ${job.processing.enabled}\n`;
            if (job.processing.steps.length > 0) {
                yaml += `      steps:\n`;
                job.processing.steps.forEach(s => { yaml += `        - ${s}\n`; });
            }
            yaml += `\n`;
            yaml += `    backup:\n`;
            yaml += `      enabled: ${job.backup.enabled}\n`;
            if (job.backup.location) yaml += `      location: ${job.backup.location}\n`;
            if (job.backup.retention_days) yaml += `      retention_days: ${job.backup.retention_days}\n`;
            yaml += `\n`;
            yaml += `    verification:\n`;
            yaml += `      method: ${job.verification.method}\n`;
            if (job.notifications) {
                const nt = job.notifications;
                yaml += `\n`;
                yaml += `    notifications:\n`;
                yaml += `      notify_on: ${JSON.stringify(nt.notify_on)}\n`;
                if (nt.slack) {
                    yaml += `      slack:\n`;
                    yaml += `        enabled: ${nt.slack.enabled}\n`;
                    if (nt.slack.channel) yaml += `        channel: ${JSON.stringify(nt.slack.channel)}\n`;
                    if (nt.slack.url) yaml += `        url: ${JSON.stringify(nt.slack.url)}\n`;
                }
                if (nt.email) {
                    yaml += `      email:\n`;
                    yaml += `        enabled: ${nt.email.enabled}\n`;
                    yaml += `        to: ${JSON.stringify(nt.email.to)}\n`;
                    if (nt.email.subject) yaml += `        subject: ${JSON.stringify(nt.email.subject)}\n`;
                    if (nt.email.url) yaml += `        url: ${JSON.stringify(nt.email.url)}\n`;
                }
            }
            yaml += `\n`;
        });
        return yaml;
    }

    // "<id>_copy", then "<id>_copy2", ... — first one not already taken
    function uniqueCopyId(baseId, takenIds) {
        const base = `${baseId || 'job'}_copy`;
        if (!takenIds.has(base)) return base;
        let n = 2;
        while (takenIds.has(`${base}${n}`)) n++;
        return `${base}${n}`;
    }

    function expandCard(cardIndex) {
        const card = document.querySelectorAll('.job-card')[cardIndex];
        if (!card) return;
        card.classList.add('expanded');
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return card;
    }

    // Duplicate Job: insert a copy right after the original. The copy starts disabled so it
    // can't run against the same source/destination before it has been edited.
    function duplicateJob(index) {
        jobsData = collectJobsFromUI(); // re-rendering would otherwise drop unsaved edits
        const copy = JSON.parse(JSON.stringify(jobsData[index]));
        copy.job_id = uniqueCopyId(copy.job_id, new Set(jobsData.map(j => j.job_id)));
        copy.enabled = false;
        jobsData.splice(index + 1, 0, copy);
        renderJobCards();
        const card = expandCard(index + 1);
        const idInput = card?.querySelector('[data-field="job_id"]');
        if (idInput) { idInput.focus(); idInput.select(); }
        showMessage(`Created "${copy.job_id}" from "${jobsData[index].job_id}" (disabled). Rename it, adjust and Save.`, 'success');
    }

    // Add Job
    document.getElementById('add-job-btn').addEventListener('click', () => {
        jobsData = collectJobsFromUI(); // keep unsaved edits in the existing cards
        const taken = new Set(jobsData.map(j => j.job_id));
        let n = jobsData.length + 1;
        while (taken.has(`new_job_${n}`)) n++;
        const newJob = {
            job_id: `new_job_${n}`,
            enabled: true,
            schedule: '0 * * * *',
            source: { type: 'local', path: '/tmp/source' },
            destination: { type: 'local', path: '/tmp/dest' },
            processing: { enabled: false, steps: [] },
            backup: { enabled: false },
            verification: { method: 'size_match' },
        };
        jobsData.push(newJob);
        renderJobCards();

        // Auto-expand the new card
        const cards = document.querySelectorAll('.job-card');
        const last = cards[cards.length - 1];
        if (last) {
            last.classList.add('expanded');
            last.scrollIntoView({ behavior: 'smooth' });
        }
    });

    // Save
    const saveBtn = document.getElementById('save-config-btn');
    const configMessage = document.getElementById('config-message');

    saveBtn.addEventListener('click', async () => {
        const jobs = collectJobsFromUI();
        if (jobs.some(j => !j.job_id)) {
            showMessage('Every job needs a Job ID.', 'error');
            return;
        }
        const ids = jobs.map(j => j.job_id);
        const repeatedId = ids.find((id, i) => ids.indexOf(id) !== i);
        if (repeatedId) {
            showMessage(`Job ID "${repeatedId}" is used by more than one job. Job IDs must be unique.`, 'error');
            return;
        }
        const noRecipients = jobs.find(j => j.notifications?.email?.enabled && !j.notifications.email.to.length);
        if (noRecipients) {
            showMessage(`Job "${noRecipients.job_id}": add at least one Email To recipient, or switch Email off.`, 'error');
            return;
        }
        const noOutcomes = jobs.find(j => (j.notifications?.slack?.enabled || j.notifications?.email?.enabled) && !j.notifications.notify_on.length);
        if (noOutcomes) {
            showMessage(`Job "${noOutcomes.job_id}": tick at least one Notify On outcome, or switch the alerts off.`, 'error');
            return;
        }
        const missingMoveTo = jobs.find(j => j.source.post_transfer_action === 'move' && !j.source.move_to);
        if (missingMoveTo) {
            showMessage(`Job "${missingMoveTo.job_id}": set a "Move To" folder, or choose another After Transfer option.`, 'error');
            return;
        }
        for (const j of jobs) {
            const tfError = validateTimeFilter(j.source.time_filter);
            if (tfError) {
                showMessage(`Job "${j.job_id}" time filter: ${tfError}.`, 'error');
                return;
            }
        }
        const yamlContent = jobsToYaml(jobs);
        const previousText = saveBtn.textContent;
        saveBtn.textContent = 'Saving...';
        saveBtn.disabled = true;

        try {
            const res = await authFetch('/api/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content: yamlContent })
            });
            const result = await res.json();
            if (res.ok) {
                showMessage(result.message, 'success');
                await loadConfig();
            } else {
                showMessage(result.detail || 'Failed to save', 'error');
            }
        } catch (e) {
            showMessage(e.message, 'error');
        } finally {
            saveBtn.textContent = previousText;
            saveBtn.disabled = false;
        }
    });

    function showMessage(msg, type) {
        configMessage.textContent = msg;
        configMessage.className = `message-banner ${type}`;
        setTimeout(() => configMessage.className = 'message-banner', 5000);
    }


    const logsDisplay = document.getElementById('logs-display');
    const refreshLogsBtn = document.getElementById('refresh-logs-btn');

    async function loadLogs() {
        if(document.getElementById('view-logs').style.display === 'none') return;
        try {
            const res = await authFetch('/logs/recent');
            if(res.ok) {
                const data = await res.json();
                logsDisplay.textContent = data.logs.join('');
                logsDisplay.parentElement.scrollTop = logsDisplay.parentElement.scrollHeight;
            }
        } catch(e) {
            console.error(e);
            logsDisplay.textContent = "Error loading logs from server.";
        }
    }

    refreshLogsBtn.addEventListener('click', loadLogs);
    setInterval(loadLogs, 3000);

    // Initial Load — deferred to after login if not yet authenticated
    if (getSession()?.token) loadDashboardData();
});
