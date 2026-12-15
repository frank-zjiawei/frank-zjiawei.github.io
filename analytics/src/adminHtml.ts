/** Password-gated analytics dashboard with Chart.js visualizations. */
export const ADMIN_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Portfolio Analytics · Dashboard</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script>
  <style>
    :root {
      --bg: #f4f6f8;
      --panel: #ffffff;
      --fg: #111827;
      --muted: #6b7280;
      --dim: #9ca3af;
      --hair: #e5e7eb;
      --accent: #0f6e56;
      --accent-2: #1d4ed8;
      --accent-3: #b45309;
      --me: #0f6e56;
      --other: #64748b;
      --shadow: 0 10px 30px -18px rgba(15, 23, 42, .35);
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0b0f14;
        --panel: #121820;
        --fg: #f3f4f6;
        --muted: #a1a1aa;
        --dim: #71717a;
        --hair: #243041;
        --accent: #5ed6aa;
        --accent-2: #93c5fd;
        --accent-3: #fbbf24;
        --me: #5ed6aa;
        --other: #94a3b8;
        --shadow: 0 12px 36px -20px rgba(0,0,0,.7);
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Libre Franklin", "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif;
      background:
        radial-gradient(1200px 500px at 10% -10%, color-mix(in srgb, var(--accent) 12%, transparent), transparent 60%),
        radial-gradient(900px 420px at 100% 0%, color-mix(in srgb, var(--accent-2) 10%, transparent), transparent 55%),
        var(--bg);
      color: var(--fg);
      line-height: 1.5;
    }
    .wrap { max-width: 1240px; margin: 0 auto; padding: 28px 20px 72px; }
    h1 { font-family: Georgia, "Songti SC", serif; font-weight: 400; font-size: 2rem; margin: 0; letter-spacing: -0.02em; }
    .sub { color: var(--muted); font-size: 13px; margin-top: 6px; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    button, select, input {
      font: inherit; color: var(--fg); background: var(--panel);
      border: 1px solid var(--hair); border-radius: 999px; padding: 8px 14px;
    }
    button { cursor: pointer; }
    button.primary { background: var(--fg); color: var(--bg); border-color: var(--fg); }
    button.active { border-color: var(--accent); color: var(--accent); }
    .cards {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 12px;
      margin-top: 22px;
    }
    @media (max-width: 980px) { .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .card {
      border: 1px solid var(--hair); border-radius: 18px; padding: 16px 18px;
      background: var(--panel); box-shadow: var(--shadow);
    }
    .card .n { font-family: Georgia, serif; font-size: 1.85rem; }
    .card .l { color: var(--dim); font-size: 11px; margin-top: 4px; letter-spacing: .12em; text-transform: uppercase; }
    .card .delta { margin-top: 8px; font-size: 12px; color: var(--muted); }
    .chart-grid {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 16px;
      margin-top: 16px;
    }
    .chart-grid.three { grid-template-columns: 1fr 1fr 1fr; }
    @media (max-width: 980px) {
      .chart-grid, .chart-grid.three { grid-template-columns: 1fr; }
    }
    .panel {
      border: 1px solid var(--hair); border-radius: 20px; overflow: hidden;
      background: var(--panel); box-shadow: var(--shadow);
    }
    .panel h2 {
      margin: 0; padding: 14px 16px 6px; font-size: 12px; letter-spacing: .16em;
      text-transform: uppercase; color: var(--dim); font-weight: 600;
    }
    .panel .hint { padding: 0 16px 10px; color: var(--muted); font-size: 12px; }
    .chart-box { padding: 4px 14px 16px; height: 280px; position: relative; }
    .chart-box.tall { height: 320px; }
    .chart-box.short { height: 240px; }
    .split {
      display: grid;
      grid-template-columns: 1.05fr .95fr;
      gap: 16px;
      margin-top: 16px;
    }
    @media (max-width: 980px) { .split { grid-template-columns: 1fr; } }
    .list { max-height: 560px; overflow: auto; }
    .item { padding: 12px 16px; border-bottom: 1px solid var(--hair); cursor: pointer; }
    .item:hover, .item.sel { background: color-mix(in srgb, var(--accent) 6%, transparent); }
    .item:last-child { border-bottom: 0; }
    .badge {
      display: inline-flex; align-items: center; gap: 6px; font-size: 11px;
      border-radius: 999px; padding: 2px 8px; border: 1px solid var(--hair);
    }
    .badge.me { color: var(--me); border-color: color-mix(in srgb, var(--me) 35%, transparent); background: color-mix(in srgb, var(--me) 12%, transparent); }
    .badge.other { color: var(--other); }
    .badge.click { color: var(--accent-2); border-color: color-mix(in srgb, var(--accent-2) 35%, transparent); background: color-mix(in srgb, var(--accent-2) 10%, transparent); }
    .meta { color: var(--dim); font-size: 12px; margin-top: 4px; }
    .path { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--muted); }
    .path + .path { margin-top: 4px; }
    #login {
      max-width: 380px; margin: 14vh auto; padding: 28px;
      border: 1px solid var(--hair); border-radius: 20px; background: var(--panel);
      box-shadow: var(--shadow);
    }
    #login h1 { font-size: 1.55rem; }
    #login input { width: 100%; margin-top: 16px; border-radius: 12px; }
    #login button { width: 100%; margin-top: 12px; }
    #err { color: #b91c1c; font-size: 13px; margin-top: 10px; min-height: 1.2em; }
    .empty { padding: 28px 16px; color: var(--dim); text-align: center; }
    .trail { padding: 8px 16px 16px; max-height: 420px; overflow: auto; }
    .trail-step { display: grid; grid-template-columns: 56px 1fr; gap: 10px; padding: 8px 0; border-bottom: 1px dashed var(--hair); }
    .trail-step:last-child { border-bottom: 0; }
    .trail-step time { color: var(--dim); font-size: 11px; font-family: ui-monospace, monospace; }
    .kpi-row { display:flex; gap:10px; flex-wrap:wrap; padding: 0 16px 14px; }
    .pill {
      border: 1px solid var(--hair); border-radius: 999px; padding: 6px 12px;
      font-size: 12px; color: var(--muted); background: color-mix(in srgb, var(--bg) 55%, transparent);
    }
    .pill strong { color: var(--fg); font-weight: 600; }
  </style>
</head>
<body>
  <div id="login">
    <h1>Portfolio Analytics</h1>
    <p class="sub">密码只保存在本浏览器。进入后可看流量趋势、渠道点击率与会话轨迹。</p>
    <input id="pw" type="password" placeholder="Admin password" autocomplete="current-password" />
    <button class="primary" id="loginBtn">进入 Dashboard</button>
    <div id="err"></div>
  </div>

  <div id="app" class="wrap" hidden>
    <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap;">
      <div>
        <h1>Analytics Dashboard</h1>
        <p class="sub"><a href="/admin/requests">Paper requests</a></p>
        <p class="sub" id="siteName">Portfolio analytics</p>
      </div>
      <div class="row">
        <select id="range">
          <option value="1">今天</option>
          <option value="7" selected>近 7 天</option>
          <option value="30">近 30 天</option>
          <option value="90">近 90 天</option>
        </select>
        <button id="who-all" class="active">全部</button>
        <button id="who-others">别人</button>
        <button id="who-me">我自己</button>
        <button id="refresh">刷新</button>
      </div>
    </div>

    <div class="cards" id="cards"></div>

    <div class="chart-grid">
      <div class="panel">
        <h2>Traffic over time</h2>
        <p class="hint">每日 sessions / pageviews / clicks</p>
        <div class="chart-box tall"><canvas id="chartTrend"></canvas></div>
      </div>
      <div class="panel">
        <h2>Visitor mix</h2>
        <p class="hint">我 vs 别人 · 以及国家分布</p>
        <div class="chart-box short"><canvas id="chartMix"></canvas></div>
        <div class="chart-box short"><canvas id="chartCountry"></canvas></div>
      </div>
    </div>

    <div class="chart-grid three" style="margin-top:16px;">
      <div class="panel">
        <h2>Channel click rate</h2>
        <p class="hint">点过该渠道的会话 ÷ 总会话</p>
        <div class="chart-box"><canvas id="chartChannels"></canvas></div>
      </div>
      <div class="panel">
        <h2>Content funnel</h2>
        <p class="hint">Sessions → Papers → Paper open</p>
        <div class="kpi-row" id="funnelPills"></div>
        <div class="chart-box"><canvas id="chartFunnel"></canvas></div>
      </div>
      <div class="panel">
        <h2>Top papers opened</h2>
        <p class="hint">按 paper_open 事件</p>
        <div class="chart-box"><canvas id="chartPapers"></canvas></div>
      </div>
    </div>

    <div class="chart-grid" style="margin-top:16px;">
      <div class="panel">
        <h2>Top pages</h2>
        <div class="chart-box"><canvas id="chartPages"></canvas></div>
      </div>
      <div class="panel">
        <h2>Top raw clicks</h2>
        <div class="chart-box"><canvas id="chartClicks"></canvas></div>
      </div>
    </div>

    <div class="split">
      <div class="panel">
        <h2>Recent sessions</h2>
        <div class="list" id="sessions"></div>
      </div>
      <div class="panel">
        <h2 id="detailTitle">Session timeline</h2>
        <div id="detail" class="trail"><div class="empty">点左边一个会话，看页面和点击</div></div>
      </div>
    </div>
  </div>

<script>
const KEY = 'pf_admin_password';
let who = 'all';
let selected = null;
let password = localStorage.getItem(KEY) || '';
const charts = {};

const $ = (id) => document.getElementById(id);
const login = $('login');
const app = $('app');

const isDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
function theme() {
  const dark = isDark();
  return {
    grid: dark ? 'rgba(255,255,255,.08)' : 'rgba(15,23,42,.08)',
    tick: dark ? '#a1a1aa' : '#6b7280',
    accent: dark ? '#5ed6aa' : '#0f6e56',
    blue: dark ? '#93c5fd' : '#1d4ed8',
    amber: dark ? '#fbbf24' : '#b45309',
    slate: dark ? '#94a3b8' : '#64748b',
    text: dark ? '#f3f4f6' : '#111827',
  };
}

async function api(path) {
  const res = await fetch(path, {
    headers: { Authorization: 'Bearer ' + password },
  });
  if (res.status === 401) throw new Error('密码不对');
  if (!res.ok) throw new Error('请求失败 ' + res.status);
  return res.json();
}

function fmt(ts) {
  return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function setWho(next) {
  who = next;
  ['all','others','me'].forEach((w) => {
    $('who-' + w).classList.toggle('active', who === w);
  });
  load();
}

$('who-all').onclick = () => setWho('all');
$('who-others').onclick = () => setWho('others');
$('who-me').onclick = () => setWho('me');
$('range').onchange = () => load();
$('refresh').onclick = () => load();

$('loginBtn').onclick = async () => {
  password = $('pw').value.trim();
  $('err').textContent = '';
  try {
    await api('/api/summary?days=7&who=all');
    localStorage.setItem(KEY, password);
    showApp();
    load();
  } catch (e) {
    $('err').textContent = e.message || String(e);
  }
};
$('pw').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('loginBtn').click();
});

function showApp() {
  login.hidden = true;
  app.hidden = false;
}

function destroyChart(id) {
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
}

function baseOptions(extra = {}) {
  const t = theme();
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: t.tick, boxWidth: 12, usePointStyle: true, pointStyle: 'circle' },
      },
      tooltip: {
        backgroundColor: isDark() ? '#0f172a' : '#111827',
        titleColor: '#fff',
        bodyColor: '#e5e7eb',
        padding: 10,
        cornerRadius: 10,
      },
    },
    scales: {
      x: {
        grid: { color: t.grid },
        ticks: { color: t.tick, maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
        border: { display: false },
      },
      y: {
        beginAtZero: true,
        grid: { color: t.grid },
        ticks: { color: t.tick, precision: 0 },
        border: { display: false },
      },
    },
    ...extra,
  };
}

function makeChart(id, config) {
  destroyChart(id);
  const ctx = $(id).getContext('2d');
  charts[id] = new Chart(ctx, config);
}

function renderCards(s) {
  $('siteName').textContent = s.siteName + ' · updated ' + fmt(Date.now());
  const avgPages = s.sessions ? (s.pageviews / s.sessions).toFixed(1) : '0';
  const clickRate = s.sessions ? ((s.clicks || 0) / s.sessions * 100).toFixed(1) : '0';
  $('cards').innerHTML = [
    ['Sessions', s.sessions, 'unique browsers'],
    ['Others', s.others, 'non-owner'],
    ['Me', s.me, 'owner-tagged'],
    ['Pageviews', s.pageviews, avgPages + ' / session'],
    ['Clicks', s.clicks || 0, clickRate + '% of sessions'],
  ].map(([l, n, d]) => (
    '<div class="card"><div class="n">' + n + '</div><div class="l">' + l + '</div><div class="delta">' + d + '</div></div>'
  )).join('');
}

function renderTrend(s) {
  const t = theme();
  const ts = s.timeseries || { labels: [], pageviews: [], clicks: [], sessions: [] };
  makeChart('chartTrend', {
    type: 'line',
    data: {
      labels: ts.labels,
      datasets: [
        {
          label: 'Sessions',
          data: ts.sessions,
          borderColor: t.accent,
          backgroundColor: color(t.accent, .18),
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          borderWidth: 2,
        },
        {
          label: 'Pageviews',
          data: ts.pageviews,
          borderColor: t.blue,
          backgroundColor: color(t.blue, .12),
          fill: true,
          tension: 0.35,
          pointRadius: 2,
          borderWidth: 2,
        },
        {
          label: 'Clicks',
          data: ts.clicks,
          borderColor: t.amber,
          backgroundColor: 'transparent',
          tension: 0.35,
          pointRadius: 2,
          borderWidth: 2,
          borderDash: [5, 4],
        },
      ],
    },
    options: baseOptions(),
  });
}

function renderMix(s) {
  const t = theme();
  makeChart('chartMix', {
    type: 'doughnut',
    data: {
      labels: ['Others', 'Me'],
      datasets: [{
        data: [s.others || 0, s.me || 0],
        backgroundColor: [color(t.slate, .85), color(t.accent, .9)],
        borderWidth: 0,
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: { position: 'bottom', labels: { color: t.tick, usePointStyle: true } },
      },
    },
  });
}

function renderCountry(s) {
  const t = theme();
  const rows = (s.countries || []).slice().reverse();
  makeChart('chartCountry', {
    type: 'bar',
    data: {
      labels: rows.map((r) => r.country),
      datasets: [{
        label: 'Sessions',
        data: rows.map((r) => r.count),
        backgroundColor: color(t.blue, .75),
        borderRadius: 8,
        barThickness: 14,
      }],
    },
    options: baseOptions({
      indexAxis: 'y',
      plugins: { legend: { display: false } },
    }),
  });
}

function renderChannels(s) {
  const t = theme();
  const rows = (s.channelRates || []).slice().reverse();
  makeChart('chartChannels', {
    type: 'bar',
    data: {
      labels: rows.map((r) => r.label),
      datasets: [{
        label: 'Click rate %',
        data: rows.map((r) => r.rate),
        backgroundColor: rows.map((_, i) => color(t.accent, 0.35 + (i / Math.max(rows.length, 1)) * 0.55)),
        borderRadius: 8,
        barThickness: 14,
      }],
    },
    options: baseOptions({
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            afterBody(items) {
              const i = items[0].dataIndex;
              const row = rows[i];
              return row ? [row.sessions + ' sessions · ' + row.clicks + ' clicks'] : [];
            },
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          max: Math.max(10, Math.ceil(Math.max(0, ...rows.map((r) => r.rate)) / 10) * 10),
          grid: { color: theme().grid },
          ticks: { color: theme().tick, callback: (v) => v + '%' },
          border: { display: false },
        },
        y: {
          grid: { display: false },
          ticks: { color: theme().tick },
          border: { display: false },
        },
      },
    }),
  });
}

function renderFunnel(s) {
  const t = theme();
  const stages = (s.funnels && s.funnels.stages) || [
    { label: 'Sessions', value: s.sessions || 0 },
    { label: 'Visited Papers', value: (s.funnels && s.funnels.researchVisitors) || 0 },
    { label: 'Opened a paper', value: (s.funnels && s.funnels.paperOpeners) || 0 },
  ];
  $('funnelPills').innerHTML = [
    '<span class="pill">Papers visit rate <strong>' + ((s.funnels && s.funnels.researchRate) || 0) + '%</strong></span>',
    '<span class="pill">Paper open rate <strong>' + ((s.funnels && s.funnels.paperOpenRate) || 0) + '%</strong></span>',
  ].join('');

  makeChart('chartFunnel', {
    type: 'bar',
    data: {
      labels: stages.map((x) => x.label),
      datasets: [{
        label: 'People',
        data: stages.map((x) => x.value),
        backgroundColor: [color(t.slate, .8), color(t.blue, .8), color(t.accent, .85)],
        borderRadius: 10,
        barThickness: 28,
      }],
    },
    options: baseOptions({
      plugins: { legend: { display: false } },
    }),
  });
}

function renderPapers(s) {
  const t = theme();
  const rows = (s.topPapers || []).slice().reverse();
  const canvas = $('chartPapers');
  if (!rows.length) {
    destroyChart('chartPapers');
    canvas.style.display = 'none';
    let empty = canvas.parentElement.querySelector('.empty');
    if (!empty) {
      empty = document.createElement('div');
      empty.className = 'empty';
      canvas.parentElement.appendChild(empty);
    }
    empty.textContent = '还没有 paper_open 数据';
    empty.hidden = false;
    return;
  }
  canvas.style.display = '';
  const empty = canvas.parentElement.querySelector('.empty');
  if (empty) empty.hidden = true;

  makeChart('chartPapers', {
    type: 'bar',
    data: {
      labels: rows.map((r) => truncate(r.label, 28)),
      datasets: [{
        label: 'Opens',
        data: rows.map((r) => r.count),
        backgroundColor: color(t.amber, .8),
        borderRadius: 8,
        barThickness: 14,
      }],
    },
    options: baseOptions({
      indexAxis: 'y',
      plugins: { legend: { display: false } },
    }),
  });
}

function renderPages(s) {
  const t = theme();
  const rows = (s.topPaths || []).slice(0, 8).reverse();
  makeChart('chartPages', {
    type: 'bar',
    data: {
      labels: rows.map((r) => truncate(r.path, 32)),
      datasets: [{
        data: rows.map((r) => r.count),
        backgroundColor: color(t.blue, .78),
        borderRadius: 8,
        barThickness: 14,
      }],
    },
    options: baseOptions({
      indexAxis: 'y',
      plugins: { legend: { display: false } },
    }),
  });
}

function renderClicks(s) {
  const t = theme();
  const rows = (s.topClicks || []).slice(0, 8).reverse();
  makeChart('chartClicks', {
    type: 'bar',
    data: {
      labels: rows.map((r) => truncate((r.name + ': ' + (r.label || '')).trim(), 34)),
      datasets: [{
        data: rows.map((r) => r.count),
        backgroundColor: color(t.accent, .78),
        borderRadius: 8,
        barThickness: 14,
      }],
    },
    options: baseOptions({
      indexAxis: 'y',
      plugins: { legend: { display: false } },
    }),
  });
}

function color(hex, a) {
  // accept #rgb/#rrggbb
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}
function truncate(s, n) {
  s = String(s || '');
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function renderSessions(list) {
  if (!list.length) {
    $('sessions').innerHTML = '<div class="empty">没有会话</div>';
    return;
  }
  $('sessions').innerHTML = list.map((s) => (
    '<div class="item' + (selected === s.id ? ' sel' : '') + '" data-id="' + s.id + '">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;">' +
        '<span class="badge ' + (s.is_owner ? 'me' : 'other') + '">' + (s.is_owner ? '我' : '访客') + '</span>' +
        '<span class="meta">' + s.page_count + ' 页' +
          (s.click_count ? ' · ' + s.click_count + ' 点击' : '') +
          ' · ' + fmt(s.last_seen) + '</span>' +
      '</div>' +
      '<div class="meta" style="margin-top:8px;">首次 ' + fmt(s.first_seen) +
        (s.referrer ? ' · 来自 ' + escapeHtml(shortRef(s.referrer)) : '') +
        (s.locale ? ' · ' + escapeHtml(s.locale) : '') +
        (s.country ? ' · ' + escapeHtml(s.country) : '') +
      '</div>' +
      (s.paths && s.paths.length
        ? '<div style="margin-top:8px;">' + s.paths.slice(0, 4).map((p) => '<div class="path">' + escapeHtml(p) + '</div>').join('') +
          (s.paths.length > 4 ? '<div class="path">+' + (s.paths.length - 4) + ' more</div>' : '') +
          '</div>'
        : '') +
    '</div>'
  )).join('');

  [...$('sessions').querySelectorAll('.item')].forEach((el) => {
    el.onclick = () => {
      selected = el.dataset.id;
      renderSessions(list);
      loadDetail(selected);
    };
  });
}

async function loadDetail(id) {
  $('detailTitle').textContent = 'Session timeline';
  $('detail').innerHTML = '<div class="empty">加载中…</div>';
  try {
    const data = await api('/api/session?id=' + encodeURIComponent(id));
    const timeline = data.timeline || [];
    $('detailTitle').textContent =
      (data.session.is_owner ? 'My timeline' : 'Visitor timeline') +
      ' · ' + (data.pages || []).length + ' pages · ' + (data.clicks || []).length + ' clicks';
    $('detail').innerHTML = timeline.length
      ? timeline.map((ev) => {
          if (ev.kind === 'click') {
            return '<div class="trail-step"><time>' + fmtTime(ev.ts) + '</time><div>' +
              '<span class="badge click">' + escapeHtml(ev.name) + '</span> ' +
              '<span>' + escapeHtml(ev.label || '') + '</span>' +
              (ev.href ? '<div class="path">' + escapeHtml(ev.href) + '</div>' : '') +
              (ev.path ? '<div class="meta">@ ' + escapeHtml(ev.path) + '</div>' : '') +
            '</div></div>';
          }
          return '<div class="trail-step"><time>' + fmtTime(ev.ts) + '</time><div>' +
            '<div class="path">' + escapeHtml(ev.path) + '</div>' +
            (ev.title ? '<div class="meta">' + escapeHtml(ev.title) + '</div>' : '') +
          '</div></div>';
        }).join('')
      : '<div class="empty">这个会话没有记录</div>';
  } catch (e) {
    $('detail').innerHTML = '<div class="empty">' + escapeHtml(e.message) + '</div>';
  }
}

function shortRef(r) {
  try { return new URL(r).hostname; } catch { return r.slice(0, 40); }
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function renderSummary(s) {
  renderCards(s);
  renderTrend(s);
  renderMix(s);
  renderCountry(s);
  renderChannels(s);
  renderFunnel(s);
  renderPapers(s);
  renderPages(s);
  renderClicks(s);
}

async function load() {
  const days = $('range').value;
  const summary = await api('/api/summary?days=' + days + '&who=' + who);
  renderSummary(summary);
  const sessions = await api('/api/sessions?days=' + days + '&who=' + who + '&limit=40');
  renderSessions(sessions.sessions);
}

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (!app.hidden) load();
});

if (password) {
  api('/api/summary?days=7&who=all').then(() => {
    showApp();
    load();
  }).catch(() => {
    localStorage.removeItem(KEY);
    password = '';
  });
}
</script>
</body>
</html>`;
