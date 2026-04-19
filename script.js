/* =============================================
   UTTARAKHAND REAL ESTATE INTELLIGENCE DASHBOARD
   script.js — Core Application Logic
   Author: Portfolio Project
   ============================================= */

// ─── State ─────────────────────────────────────
let allProjects   = [];      // full dataset
let filtered      = [];      // currently visible projects
let selected      = new Set(); // project IDs selected for comparison
let viewMode      = 'grid';  // 'grid' | 'table'

// Chart instances (kept to destroy/re-render on filter)
let cityChart = null;
let typeChart = null;
let devChart  = null;

// Active filter state
const filters = {
  city:       'All',
  statuses:   ['Completed', 'Under Construction', 'Approved'],
  type:       'All',
  developer:  'All',
  invMin:     0,
  invMax:     900,
  sort:       'name',
};

// ─── Boot ───────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  fetch('data.json')
    .then(r => r.json())
    .then(data => {
      allProjects = data;
      filtered    = [...data];
      init();
    })
    .catch(() => {
      // Graceful fallback if running without a server
      document.querySelector('.project-grid').innerHTML =
        `<div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <div class="empty-state-text">
            Could not load data.json.<br>
            Run a local server: <code>npx serve .</code> or open via GitHub Pages.
          </div>
        </div>`;
    });
});

// ─── Initialization ─────────────────────────────
function init() {
  populateDeveloperDropdown();
  bindFilters();
  bindViewToggle();
  bindCompareButton();
  bindModalClose();
  applyFilters(); // initial render
}

// ─── Populate developer dropdown from data ──────
function populateDeveloperDropdown() {
  const devs   = [...new Set(allProjects.map(p => p.developer))].sort();
  const select = document.getElementById('developerFilter');
  devs.forEach(d => {
    const opt = document.createElement('option');
    opt.value = d;
    opt.textContent = d;
    select.appendChild(opt);
  });
}

// ─── Bind all filter events ─────────────────────
function bindFilters() {
  // City chips
  document.querySelectorAll('.chip[data-city]').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip[data-city]').forEach(c => c.classList.remove('chip-active'));
      chip.classList.add('chip-active');
      filters.city = chip.dataset.city;
      applyFilters();
    });
  });

  // Status checkboxes
  document.querySelectorAll('#statusFilter input[type="checkbox"]').forEach(cb => {
    cb.addEventListener('change', () => {
      filters.statuses = [...document.querySelectorAll('#statusFilter input:checked')].map(i => i.value);
      applyFilters();
    });
  });

  // Type select
  document.getElementById('typeFilter').addEventListener('change', e => {
    filters.type = e.target.value;
    applyFilters();
  });

  // Developer select
  document.getElementById('developerFilter').addEventListener('change', e => {
    filters.developer = e.target.value;
    applyFilters();
  });

  // Investment range sliders
  const minSlider = document.getElementById('invMin');
  const maxSlider = document.getElementById('invMax');
  const minVal    = document.getElementById('minVal');
  const maxVal    = document.getElementById('maxVal');

  minSlider.addEventListener('input', () => {
    filters.invMin = parseInt(minSlider.value);
    if (filters.invMin > filters.invMax - 10) {
      filters.invMin = filters.invMax - 10;
      minSlider.value = filters.invMin;
    }
    minVal.textContent = filters.invMin;
    applyFilters();
  });

  maxSlider.addEventListener('input', () => {
    filters.invMax = parseInt(maxSlider.value);
    if (filters.invMax < filters.invMin + 10) {
      filters.invMax = filters.invMin + 10;
      maxSlider.value = filters.invMax;
    }
    maxVal.textContent = filters.invMax;
    applyFilters();
  });

  // Sort
  document.getElementById('sortFilter').addEventListener('change', e => {
    filters.sort = e.target.value;
    applyFilters();
  });

  // Reset
  document.getElementById('btnReset').addEventListener('click', resetFilters);
}

// ─── Reset Filters ──────────────────────────────
function resetFilters() {
  filters.city      = 'All';
  filters.statuses  = ['Completed', 'Under Construction', 'Approved'];
  filters.type      = 'All';
  filters.developer = 'All';
  filters.invMin    = 0;
  filters.invMax    = 900;
  filters.sort      = 'name';

  // Reset UI
  document.querySelectorAll('.chip[data-city]').forEach(c => c.classList.remove('chip-active'));
  document.querySelector('.chip[data-city="All"]').classList.add('chip-active');
  document.querySelectorAll('#statusFilter input').forEach(cb => cb.checked = true);
  document.getElementById('typeFilter').value      = 'All';
  document.getElementById('developerFilter').value = 'All';
  document.getElementById('invMin').value = 0;
  document.getElementById('invMax').value = 900;
  document.getElementById('minVal').textContent = '0';
  document.getElementById('maxVal').textContent = '900';
  document.getElementById('sortFilter').value = 'name';

  applyFilters();
}

// ─── Core Filter + Sort Logic ───────────────────
function applyFilters() {
  filtered = allProjects.filter(p => {
    if (filters.city !== 'All' && p.city !== filters.city) return false;
    if (!filters.statuses.includes(p.status)) return false;
    if (filters.type !== 'All' && p.type !== filters.type) return false;
    if (filters.developer !== 'All' && p.developer !== filters.developer) return false;
    if (p.investment < filters.invMin || p.investment > filters.invMax) return false;
    return true;
  });

  // Sort
  filtered.sort((a, b) => {
    switch (filters.sort) {
      case 'investment-desc': return b.investment - a.investment;
      case 'investment-asc':  return a.investment - b.investment;
      case 'units-desc':      return b.units - a.units;
      case 'launchDate':      return new Date(a.launchDate) - new Date(b.launchDate);
      default:                return a.name.localeCompare(b.name);
    }
  });

  renderResults();
  updateKPIs();
  renderCharts();
  renderInsights();
}

// ─── Render Cards ───────────────────────────────
function renderResults() {
  document.getElementById('resultCount').textContent = filtered.length;

  if (viewMode === 'grid') {
    renderGrid();
  } else {
    renderTable();
  }
}

function renderGrid() {
  const grid = document.getElementById('projectGrid');

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">
      <div class="empty-state-icon">🔍</div>
      <div class="empty-state-text">No projects match your current filters.</div>
    </div>`;
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const isSelected = selected.has(p.id);
    const statusClass = {
      'Completed':         'status-completed',
      'Under Construction':'status-under-construction',
      'Approved':          'status-approved',
    }[p.status] || '';

    const cityClass = p.city === 'Nainital' ? 'city-nainital' : 'city-haldwani';

    return `
    <div class="project-card ${isSelected ? 'selected' : ''}" 
         data-id="${p.id}" 
         onclick="openDetail(${p.id})">
      <div class="card-header">
        <span class="card-city-badge ${cityClass}">${p.city}</span>
        <input 
          type="checkbox" 
          class="card-checkbox" 
          ${isSelected ? 'checked' : ''} 
          onclick="toggleSelect(event, ${p.id})"
          title="Add to comparison"
        />
      </div>
      <div class="card-body">
        <div class="card-name">${p.name}</div>
        <div class="card-area">${p.area}</div>
        <div class="card-meta">
          <div class="card-meta-item">
            <div class="card-meta-label">Investment</div>
            <div class="card-meta-value card-investment">₹${p.investment} Cr</div>
          </div>
          <div class="card-meta-item">
            <div class="card-meta-label">Units</div>
            <div class="card-meta-value">${p.units.toLocaleString()}</div>
          </div>
          <div class="card-meta-item">
            <div class="card-meta-label">Price From</div>
            <div class="card-meta-value">₹${p.priceRange.min}L</div>
          </div>
          <div class="card-meta-item">
            <div class="card-meta-label">Launch</div>
            <div class="card-meta-value">${formatDate(p.launchDate)}</div>
          </div>
        </div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px;">👷 ${p.developer}</div>
      </div>
      <div class="card-footer">
        <span class="status-badge ${statusClass}">${p.status}</span>
        <span class="card-type-tag">${p.type}</span>
      </div>
    </div>`;
  }).join('');
}

function renderTable() {
  const tbody = document.getElementById('projectTableBody');
  const statusClass = s => ({
    'Completed':          'status-completed',
    'Under Construction': 'status-under-construction',
    'Approved':           'status-approved',
  }[s] || '');

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:32px;color:var(--muted)">No projects match current filters.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(p => `
    <tr>
      <td style="text-align:center">
        <input type="checkbox" class="table-checkbox" 
          ${selected.has(p.id) ? 'checked' : ''}
          onclick="toggleSelect(event, ${p.id})" />
      </td>
      <td>
        <div class="table-name" style="cursor:pointer" onclick="openDetail(${p.id})">${p.name}</div>
        <div style="font-size:11px;color:var(--muted)">${p.area}</div>
      </td>
      <td>${p.city}</td>
      <td>${p.type}</td>
      <td style="font-size:13px">${p.developer}</td>
      <td style="color:var(--saffron);font-weight:700">₹${p.investment} Cr</td>
      <td>${p.units.toLocaleString()}</td>
      <td><span class="status-badge ${statusClass(p.status)}">${p.status}</span></td>
    </tr>`).join('');
}

// ─── View Toggle ────────────────────────────────
function bindViewToggle() {
  document.getElementById('btnGrid').addEventListener('click', () => {
    viewMode = 'grid';
    document.getElementById('btnGrid').classList.add('active');
    document.getElementById('btnTable').classList.remove('active');
    document.getElementById('projectGrid').classList.remove('hidden');
    document.getElementById('projectTableWrap').classList.add('hidden');
    renderGrid();
  });

  document.getElementById('btnTable').addEventListener('click', () => {
    viewMode = 'table';
    document.getElementById('btnTable').classList.add('active');
    document.getElementById('btnGrid').classList.remove('active');
    document.getElementById('projectTableWrap').classList.remove('hidden');
    document.getElementById('projectGrid').classList.add('hidden');
    renderTable();
  });
}

// ─── Select / Compare ───────────────────────────
function toggleSelect(event, id) {
  event.stopPropagation();

  if (selected.has(id)) {
    selected.delete(id);
  } else {
    if (selected.size >= 4) {
      alert('You can compare up to 4 projects at once. Deselect one to add another.');
      event.target.checked = false;
      return;
    }
    selected.add(id);
  }

  // Update compare button
  const btn   = document.getElementById('btnCompare');
  const count = document.getElementById('compareCount');
  count.textContent = selected.size;
  btn.disabled = selected.size < 2;

  // Re-render to reflect selected state
  if (viewMode === 'grid') renderGrid();
}

function bindCompareButton() {
  document.getElementById('btnCompare').addEventListener('click', openCompareModal);
}

// ─── Comparison Modal ───────────────────────────
function openCompareModal() {
  const projects = [...selected].map(id => allProjects.find(p => p.id === id));
  const modal    = document.getElementById('compareModal');
  const body     = document.getElementById('modalBody');

  const fields = [
    { key: 'city',       label: 'City' },
    { key: 'area',       label: 'Area / Location' },
    { key: 'type',       label: 'Project Type' },
    { key: 'developer',  label: 'Developer' },
    { key: 'investment', label: 'Investment (₹ Cr)', format: v => `₹${v} Cr` },
    { key: 'priceRange', label: 'Price Range (₹ Lakh)', format: v => `₹${v.min}L – ₹${v.max}L` },
    { key: 'units',      label: 'Total Units', format: v => v.toLocaleString() },
    { key: 'status',     label: 'Status' },
    { key: 'launchDate', label: 'Launch Date', format: v => formatDate(v) },
    { key: 'partners',   label: 'Partners / Investors', format: v => v.join(', ') },
    { key: 'description',label: 'Description' },
  ];

  const headerCells = projects.map(p => `<th>${p.name}</th>`).join('');

  const rowsHtml = fields.map((f, i) => {
    const cells = projects.map(p => {
      const raw = p[f.key];
      const val = f.format ? f.format(raw) : raw;
      return `<td>${val}</td>`;
    }).join('');
    return `<tr class="${i % 2 === 0 ? 'highlight-row' : ''}">
      <td>${f.label}</td>${cells}
    </tr>`;
  }).join('');

  body.innerHTML = `
    <div style="overflow-x:auto">
      <table class="compare-table">
        <thead>
          <tr>
            <th style="width:160px">Attribute</th>
            ${headerCells}
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    <p style="margin-top:16px;font-size:12px;color:var(--muted);text-align:right">
      Comparing ${projects.length} projects · Select different projects on the dashboard to update
    </p>`;

  modal.classList.remove('hidden');
}

// ─── Detail Modal ────────────────────────────────
function openDetail(id) {
  const p = allProjects.find(p => p.id === id);
  if (!p) return;

  const modal = document.getElementById('detailModal');
  const body  = document.getElementById('detailBody');
  document.getElementById('detailTitle').textContent = p.name;

  const statusClass = {
    'Completed':         'status-completed',
    'Under Construction':'status-under-construction',
    'Approved':          'status-approved',
  }[p.status] || '';

  body.innerHTML = `
    <div style="margin-bottom:16px">
      <span class="status-badge ${statusClass}">${p.status}</span>
      <span style="margin-left:8px;font-size:12px;color:var(--muted)">${p.type}</span>
    </div>
    <div class="detail-row">
      <div class="detail-key">City / Area</div>
      <div class="detail-val">📍 ${p.city} — ${p.area}</div>
    </div>
    <div class="detail-row">
      <div class="detail-key">Developer</div>
      <div class="detail-val">👷 ${p.developer}</div>
    </div>
    <div class="detail-row">
      <div class="detail-key">Partners</div>
      <div class="detail-val">${p.partners.map(pt => `<span class="partner-chip">${pt}</span>`).join('')}</div>
    </div>
    <div class="detail-row">
      <div class="detail-key">Investment</div>
      <div class="detail-val" style="color:var(--saffron);font-family:'Playfair Display',serif;font-size:22px;font-weight:700">₹${p.investment} Cr</div>
    </div>
    <div class="detail-row">
      <div class="detail-key">Price Range</div>
      <div class="detail-val">₹${p.priceRange.min} Lakh – ₹${p.priceRange.max} Lakh</div>
    </div>
    <div class="detail-row">
      <div class="detail-key">Total Units</div>
      <div class="detail-val">${p.units.toLocaleString()} units</div>
    </div>
    <div class="detail-row">
      <div class="detail-key">Launch Date</div>
      <div class="detail-val">📅 ${formatDate(p.launchDate)}</div>
    </div>
    <div class="detail-row">
      <div class="detail-key">Description</div>
      <div class="detail-val" style="font-style:italic">${p.description}</div>
    </div>
    <div style="margin-top:20px;display:flex;gap:10px">
      <button onclick="toggleSelect({stopPropagation:()=>{}}, ${p.id}); document.getElementById('detailModal').classList.add('hidden');"
        style="background:var(--navy);color:white;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;font-family:'DM Sans',sans-serif;font-weight:600;">
        ${selected.has(p.id) ? '✓ Added to Compare' : '+ Add to Compare'}
      </button>
    </div>`;

  modal.classList.remove('hidden');
}

// ─── Modal Close ─────────────────────────────────
function bindModalClose() {
  document.getElementById('modalClose').addEventListener('click', () => {
    document.getElementById('compareModal').classList.add('hidden');
  });
  document.getElementById('detailClose').addEventListener('click', () => {
    document.getElementById('detailModal').classList.add('hidden');
  });
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) overlay.classList.add('hidden');
    });
  });
}

// ─── KPI Update ──────────────────────────────────
function updateKPIs() {
  const totalInv   = filtered.reduce((sum, p) => sum + p.investment, 0);
  const totalUnits = filtered.reduce((sum, p) => sum + p.units, 0);
  const avgPrice   = filtered.length
    ? Math.round(filtered.reduce((sum, p) => sum + (p.priceRange.min + p.priceRange.max) / 2, 0) / filtered.length)
    : 0;
  const completed  = filtered.filter(p => p.status === 'Completed').length;
  const active     = filtered.filter(p => p.status !== 'Completed').length;

  document.getElementById('kpiTotal').textContent      = filtered.length;
  document.getElementById('kpiInvestment').textContent = `₹${totalInv.toLocaleString()} Cr`;
  document.getElementById('kpiAvgPrice').textContent   = `₹${avgPrice} L`;
  document.getElementById('kpiUnits').textContent      = totalUnits.toLocaleString();
  document.getElementById('kpiCompleted').textContent  = completed;
  document.getElementById('kpiActive').textContent     = active;
}

// ─── Charts ──────────────────────────────────────
function renderCharts() {
  renderCityChart();
  renderTypeChart();
  renderDevChart();
}

// Chart colour palettes
const SAFFRON_PALETTE = ['#e8922a', '#f4b566', '#c97218', '#ffd08a', '#a85e12', '#ffe3b0'];
const NAVY_PALETTE    = ['#0f1e36', '#1a2f50', '#24426e', '#2c5282', '#3d6a9f', '#6b91b5'];
const MIX_PALETTE     = ['#e8922a','#0f1e36','#2ecc71','#3498db','#9b59b6','#e74c3c','#1abc9c'];

function renderCityChart() {
  const ctx = document.getElementById('cityChart').getContext('2d');

  // Aggregate by city from filtered
  const cityMap = {};
  filtered.forEach(p => {
    cityMap[p.city] = (cityMap[p.city] || 0) + p.investment;
  });

  const labels = Object.keys(cityMap);
  const values = Object.values(cityMap);

  if (cityChart) cityChart.destroy();

  cityChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Investment (₹ Cr)',
        data: values,
        backgroundColor: ['#e8922a', '#1a2f50', '#2ecc71', '#3498db'],
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => `₹${ctx.parsed.y.toLocaleString()} Cr`
          }
        }
      },
      scales: {
        y: {
          grid: { color: '#e8ecf2' },
          ticks: { callback: v => `₹${v}` }
        },
        x: { grid: { display: false } }
      }
    }
  });
}

function renderTypeChart() {
  const ctx = document.getElementById('typeChart').getContext('2d');

  const typeMap = {};
  filtered.forEach(p => {
    typeMap[p.type] = (typeMap[p.type] || 0) + 1;
  });

  const labels = Object.keys(typeMap);
  const values = Object.values(typeMap);

  if (typeChart) typeChart.destroy();

  typeChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: MIX_PALETTE,
        borderWidth: 3,
        borderColor: '#ffffff',
        hoverOffset: 6,
      }]
    },
    options: {
      responsive: true,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            font: { size: 12, family: 'DM Sans' },
            padding: 16,
            usePointStyle: true,
            pointStyleWidth: 10,
          }
        }
      }
    }
  });
}

function renderDevChart() {
  const ctx = document.getElementById('devChart').getContext('2d');

  // Sum investment by developer from filtered
  const devMap = {};
  filtered.forEach(p => {
    devMap[p.developer] = (devMap[p.developer] || 0) + p.investment;
  });

  // Sort desc, take top 8
  const sorted = Object.entries(devMap).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const labels = sorted.map(d => d[0]);
  const values = sorted.map(d => d[1]);

  if (devChart) devChart.destroy();

  devChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Investment (₹ Cr)',
        data: values,
        backgroundColor: labels.map((_, i) => i === 0 ? '#e8922a' : i === 1 ? '#f4b566' : '#1a2f50'),
        borderRadius: 6,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: { label: ctx => `₹${ctx.parsed.x.toLocaleString()} Cr` }
        }
      },
      scales: {
        x: {
          grid: { color: '#e8ecf2' },
          ticks: { callback: v => `₹${v}` }
        },
        y: {
          grid: { display: false },
          ticks: { font: { size: 12 } }
        }
      }
    }
  });
}

// ─── Insights ─────────────────────────────────────
function renderInsights() {
  const grid = document.getElementById('insightsGrid');

  if (filtered.length === 0) {
    grid.innerHTML = '<p style="color:var(--muted)">No data to show insights.</p>';
    return;
  }

  // Total investment
  const totalInv = filtered.reduce((s, p) => s + p.investment, 0);

  // Top developer
  const devMap = {};
  filtered.forEach(p => devMap[p.developer] = (devMap[p.developer] || 0) + p.investment);
  const topDev = Object.entries(devMap).sort((a, b) => b[1] - a[1])[0];

  // Top city
  const cityMap = {};
  filtered.forEach(p => cityMap[p.city] = (cityMap[p.city] || 0) + p.investment);
  const topCity = Object.entries(cityMap).sort((a, b) => b[1] - a[1])[0];

  // Avg units per project
  const avgUnits = Math.round(filtered.reduce((s, p) => s + p.units, 0) / filtered.length);

  // Largest project
  const largest = [...filtered].sort((a, b) => b.investment - a.investment)[0];

  // Most active type
  const typeMap = {};
  filtered.forEach(p => typeMap[p.type] = (typeMap[p.type] || 0) + 1);
  const topType = Object.entries(typeMap).sort((a, b) => b[1] - a[1])[0];

  // Under construction count
  const underConstr = filtered.filter(p => p.status === 'Under Construction').length;

  // Completion rate
  const compRate = Math.round((filtered.filter(p => p.status === 'Completed').length / filtered.length) * 100);

  const insights = [
    { label: 'Total Investment in View', value: `₹${totalInv.toLocaleString()} Cr`, sub: `Across ${filtered.length} projects` },
    { label: 'Top Developer by Investment', value: topDev[0], sub: `₹${topDev[1]} Cr across projects` },
    { label: 'Leading City', value: topCity[0], sub: `₹${topCity[1]} Cr total investment` },
    { label: 'Most Common Project Type', value: topType[0], sub: `${topType[1]} projects in view` },
    { label: 'Largest Single Project', value: largest.name, sub: `₹${largest.investment} Cr — ${largest.city}` },
    { label: 'Average Units per Project', value: avgUnits.toLocaleString(), sub: 'Residential & mixed-use' },
    { label: 'Active (Under Construction)', value: `${underConstr} Projects`, sub: 'Capital deployment ongoing' },
    { label: 'Completion Rate', value: `${compRate}%`, sub: 'Of filtered projects delivered' },
  ];

  grid.innerHTML = insights.map(i => `
    <div class="insight-card">
      <div class="insight-label">${i.label}</div>
      <div class="insight-value">${i.value}</div>
      <div class="insight-sub">${i.sub}</div>
    </div>`).join('');
}

// ─── Utility ─────────────────────────────────────
function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}
