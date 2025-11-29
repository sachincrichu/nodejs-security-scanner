const API_BASE = "http://localhost:4000";

function initDarkMode() {
  const toggles = document.querySelectorAll('#darkModeToggle');
  const saved = localStorage.getItem('darkMode') === 'true';
  setDarkMode(saved);
  toggles.forEach(t => {
    t.checked = saved;
    t.addEventListener('change', (e) => setDarkMode(e.target.checked));
  });
}
function setDarkMode(enabled) {
  if (enabled) document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  localStorage.setItem('darkMode', enabled);
}

async function loadScanHistory(page = 1) {
  const pageSize = parseInt(document.getElementById('pageSize').value || '10', 10);
  const search = (document.getElementById('searchInput')?.value || '').toLowerCase();

  try {
    const res = await fetch(`${API_BASE}/scans`);
    const data = await res.json();
    let rows = data.scans;

    if (search) {
      rows = rows.filter(r => {
        return (r.target_url || '').toLowerCase().includes(search) ||
               (r.status || '').toLowerCase().includes(search) ||
               (r.id || '').toLowerCase().includes(search);
      });
    }

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (page > totalPages) page = totalPages;

    const start = (page - 1) * pageSize;
    const pageRows = rows.slice(start, start + pageSize);

    const tbody = document.getElementById('scanTableBody');
    tbody.innerHTML = '';
    for (const s of pageRows) {
      const meta = s.meta || {};
      const spider = meta.spiderProgress || 0;
      const active = meta.activeProgress || 0;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="max-width:180px; overflow:hidden; text-overflow:ellipsis;">${s.id}</td>
        <td>${s.target_url}</td>
        <td><span class="badge ${statusBadgeClass(s.status)}">${s.status}</span></td>
        <td style="min-width:180px;">
          <div class="progress mb-1" style="height:8px;">
            <div class="progress-bar" role="progressbar" style="width:${spider}%;" title="spider ${spider}%"></div>
          </div>
          <div class="progress" style="height:8px;">
            <div class="progress-bar bg-danger" role="progressbar" style="width:${active}%;" title="active ${active}%"></div>
          </div>
        </td>
        <td><a class="btn btn-sm btn-outline-primary" href="scan.html?id=${s.id}">View</a></td>
      `;
      tbody.appendChild(tr);
    }

    renderPagination(page, totalPages);

  } catch (err) {
    console.error('loadScanHistory', err);
  }
}

function statusBadgeClass(status) {
  if (!status) return 'badge-secondary';
  const s = status.toLowerCase();
  if (s === 'running') return 'bg-success text-white';
  if (s === 'queued') return 'bg-warning text-dark';
  if (s === 'done') return 'bg-primary text-white';
  if (s === 'error') return 'bg-danger text-white';
  return 'bg-secondary text-white';
}

function renderPagination(current, totalPages) {
  const el = document.getElementById('pagination');
  if (!el) return;
  el.innerHTML = '';
  for (let i = 1; i <= totalPages; i++) {
    const li = document.createElement('li');
    li.className = `page-item ${i === current ? 'active' : ''}`;
    li.innerHTML = `<a class="page-link" href="#">${i}</a>`;
    li.onclick = (ev) => { ev.preventDefault(); loadScanHistory(i); };
    el.appendChild(li);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initDarkMode();

  const form = document.getElementById('scanForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = document.getElementById('targetUrl').value;
      const msg = document.getElementById('scanMessage');
      msg.textContent = 'Starting scan...';
      try {
        const res = await fetch(`${API_BASE}/scan`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
        const data = await res.json();
        msg.textContent = `Scan started: ${data.scanId}`;
        loadScanHistory(1);
      } catch (err) {
        msg.textContent = 'Failed to start scan';
        console.error(err);
      }
    });

    document.getElementById('refreshBtn').addEventListener('click', () => loadScanHistory(1));
    document.getElementById('pageSize').addEventListener('change', () => loadScanHistory(1));
    document.getElementById('searchInput').addEventListener('input', () => loadScanHistory(1));

    loadScanHistory(1);
  }

  if (window.location.pathname.endsWith('scan.html')) {
    initScanDetails();
  }
});

let pollInterval = null;
let pollingRunning = true;
function initScanDetails() {
  initDarkMode();
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (!id) return;

  const pollToggleBtn = document.getElementById('pollToggleBtn');
  if (pollToggleBtn) {
    pollToggleBtn.addEventListener('click', () => {
      pollingRunning = !pollingRunning;
      pollToggleBtn.textContent = pollingRunning ? 'Stop Live Poll' : 'Start Live Poll';
    });
  }

  loadScanDetails(id);
  pollInterval = setInterval(() => {
    if (pollingRunning) loadScanStatus(id);
  }, 3000);
}

async function loadScanDetails(id) {
  try {
    const res = await fetch(`${API_BASE}/scan/${id}`);
    const data = await res.json();
    const scan = data.scan;

    document.getElementById('scanInfo').innerHTML = `
      <h5>Scan Summary</h5>
      <p><strong>Scan ID:</strong> ${scan.id}</p>
      <p><strong>Target:</strong> ${scan.target_url}</p>
      <p><strong>Status:</strong> ${scan.status}</p>
      <p><strong>Date:</strong> ${new Date(scan.created_at).toLocaleString()}</p>
    `;

    const tbody = document.getElementById('findingsTable');
    tbody.innerHTML = '';
    for (const f of data.findings) {
      const tr = document.createElement('tr');
      const sevClass = severityBadgeClass(f.severity);
      tr.innerHTML = `
        <td>${f.tool}</td>
        <td><span class="badge ${sevClass}">${f.severity}</span></td>
        <td>${escapeHtml(f.title)}</td>
        <td>${escapeHtml(truncate(f.description || '', 300))}</td>
      `;
      tbody.appendChild(tr);
    }

    const downloadPdfBtn = document.getElementById('downloadPdfBtn');
    const downloadCsvBtn = document.getElementById('downloadCsvBtn');
    if (downloadPdfBtn) downloadPdfBtn.href = `${API_BASE}/reports/${id}/pdf`;
    if (downloadCsvBtn) downloadCsvBtn.href = `${API_BASE}/scan/${id}/csv`;

    loadScanStatus(id);
  } catch (err) {
    console.error('loadScanDetails', err);
  }
}

async function loadScanStatus(id) {
  try {
    const res = await fetch(`${API_BASE}/scan/${id}/status`);
    const data = await res.json();

    const spiderPct = Math.round(data.spiderProgress || 0);
    const activePct = Math.round(data.activeProgress || 0);

    const spiderBar = document.getElementById('spiderBar');
    if (spiderBar) {
      spiderBar.style.width = spiderPct + '%';
      spiderBar.textContent = spiderPct + '%';
    }

    const activeBar = document.getElementById('activeBar');
    if (activeBar) {
      activeBar.style.width = activePct + '%';
      activeBar.textContent = activePct + '%';
    }

    const scanInfo = document.getElementById('scanInfo');
    if (scanInfo) {
      const statusLine = `<p><strong>Status:</strong> ${data.status}</p>`;
      const html = scanInfo.innerHTML.replace(/<p><strong>Status:<\/strong>.*?<\/p>/, statusLine);
      scanInfo.innerHTML = html;
    }

    if (data.status === 'done' || data.status === 'error') {
      pollingRunning = false;
      const pollToggleBtn = document.getElementById('pollToggleBtn');
      if (pollToggleBtn) pollToggleBtn.textContent = 'Start Live Poll';
    }

  } catch (err) {
    console.error('loadScanStatus', err);
  }
}

function severityBadgeClass(sev) {
  if (!sev) return 'badge-UNKNOWN';
  const s = String(sev).toUpperCase();
  if (s.includes('CRITICAL')) return 'badge-CRITICAL';
  if (s.includes('HIGH')) return 'badge-HIGH';
  if (s.includes('MEDIUM')) return 'badge-MEDIUM';
  if (s.includes('LOW')) return 'badge-LOW';
  if (s.includes('INFO')) return 'badge-INFO';
  return 'badge-UNKNOWN';
}
function escapeHtml(str) {
  return String(str)
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function truncate(s, n) {
  if (!s) return '';
  return s.length > n ? s.slice(0, n) + '...' : s;
}
