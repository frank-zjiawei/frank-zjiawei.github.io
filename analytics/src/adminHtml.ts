/** Password-gated analytics dashboard, served by the Worker. */
export const ADMIN_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>访问记录 · Portfolio</title>
  <style>
    :root {
      --bg: #fff;
      --fg: #111;
      --muted: #525252;
      --dim: #737373;
      --hair: #e5e5e5;
      --surface: #fafafa;
      --accent: #0f6e56;
      --me: #0f6e56;
      --other: #111;
      --click: #1d4ed8;
      --rate: #0f6e56;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0a0a0a;
        --fg: #f5f5f5;
        --muted: #a3a3a3;
        --dim: #737373;
        --hair: #2a2a2a;
        --surface: #141414;
        --accent: #5ed6aa;
        --me: #5ed6aa;
        --other: #f5f5f5;
        --click: #93c5fd;
        --rate: #5ed6aa;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Libre Franklin", "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif;
      background: var(--bg);
      color: var(--fg);
      line-height: 1.5;
    }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 28px 20px 64px; }
    h1 { font-family: Georgia, "Songti SC", serif; font-weight: 400; font-size: 1.9rem; margin: 0; }
    .sub { color: var(--dim); font-size: 13px; margin-top: 6px; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 22px; }
    button, select, input {
      font: inherit; color: var(--fg); background: var(--bg);
      border: 1px solid var(--hair); border-radius: 999px; padding: 8px 14px;
    }
    button { cursor: pointer; }
    button.primary { background: var(--fg); color: var(--bg); border-color: var(--fg); }
    button.active { border-color: var(--accent); color: var(--accent); }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; margin-top: 22px; }
    .card { border: 1px solid var(--hair); border-radius: 14px; padding: 16px; background: var(--surface); }
    .card .n { font-family: Georgia, serif; font-size: 1.8rem; }
    .card .l { color: var(--dim); font-size: 12px; margin-top: 4px; letter-spacing: .08em; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1.05fr .95fr; gap: 18px; margin-top: 22px; }
    @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
    .panel { border: 1px solid var(--hair); border-radius: 16px; overflow: hidden; }
    .panel h2 { margin: 0; padding: 14px 16px; font-size: 13px; letter-spacing: .16em; text-transform: uppercase; color: var(--dim); border-bottom: 1px solid var(--hair); }
    .panel .hint { padding: 0 16px 12px; color: var(--dim); font-size: 12px; border-bottom: 1px solid var(--hair); }
    .list { max-height: 560px; overflow: auto; }
    .item { padding: 12px 16px; border-bottom: 1px solid var(--hair); cursor: pointer; }
    .item:hover, .item.sel { background: var(--surface); }
    .item:last-child { border-bottom: 0; }
    .badge { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; border-radius: 999px; padding: 2px 8px; border: 1px solid var(--hair); }
    .badge.me { color: var(--me); border-color: color-mix(in srgb, var(--me) 35%, transparent); background: color-mix(in srgb, var(--me) 12%, transparent); }
    .badge.other { color: var(--muted); }
    .badge.click { color: var(--click); border-color: color-mix(in srgb, var(--click) 35%, transparent); background: color-mix(in srgb, var(--click) 10%, transparent); }
    .meta { color: var(--dim); font-size: 12px; margin-top: 4px; }
    .path { font-family: ui-monospace, monospace; font-size: 12px; color: var(--muted); }
    .path + .path { margin-top: 4px; }
    .bar { display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid var(--hair); }
    .bar .fill { height: 8px; border-radius: 999px; background: var(--accent); min-width: 4px; }
    .bar .fill.click { background: var(--click); }
    .bar .fill.rate { background: var(--rate); }
    .bar .label { flex: 1; font-size: 12px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bar .label code { font-family: ui-monospace, monospace; font-size: 11px; color: var(--dim); }
    .bar .count { color: var(--dim); font-size: 12px; min-width: 36px; text-align: right; }
    .bar .pct { font-family: Georgia, serif; font-size: 15px; min-width: 52px; text-align: right; color: var(--fg); }
    .channel { padding: 12px 16px; border-bottom: 1px solid var(--hair); }
    .channel:last-child { border-bottom: 0; }
    .channel-top { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
    .channel-name { font-size: 14px; }
    .channel-rate { font-family: Georgia, serif; font-size: 1.35rem; }
    .channel-meta { color: var(--dim); font-size: 12px; margin-top: 4px; }
    .track { margin-top: 10px; height: 8px; border-radius: 999px; background: var(--hair); overflow: hidden; }
    .track > span { display: block; height: 100%; background: var(--rate); border-radius: 999px; min-width: 0; }
    .funnels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding: 14px 16px; }
    @media (max-width: 560px) { .funnels { grid-template-columns: 1fr; } }
    .funnel { border: 1px solid var(--hair); border-radius: 12px; padding: 12px; background: var(--surface); }
    .funnel .n { font-family: Georgia, serif; font-size: 1.4rem; }
    .funnel .l { color: var(--dim); font-size: 12px; margin-top: 4px; }
    #login { max-width: 360px; margin: 12vh auto; padding: 28px; border: 1px solid var(--hair); border-radius: 18px; }
    #login h1 { font-size: 1.5rem; }
    #login input { width: 100%; margin-top: 16px; border-radius: 10px; }
    #login button { width: 100%; margin-top: 12px; }
    #err { color: #b91c1c; font-size: 13px; margin-top: 10px; min-height: 1.2em; }
    .empty { padding: 28px 16px; color: var(--dim); text-align: center; }
    .trail { padding: 8px 16px 16px; max-height: 420px; overflow: auto; }
    .trail-step { display: grid; grid-template-columns: 56px 1fr; gap: 10px; padding: 8px 0; border-bottom: 1px dashed var(--hair); }
    .trail-step:last-child { border-bottom: 0; }
    .trail-step time { color: var(--dim); font-size: 11px; font-family: ui-monospace, monospace; }
  </style>
</head>
<body>
  <div id="login">
    <h1>访问记录</h1>
    <p class="sub">输入后台密码。密码只存在这个浏览器里。</p>
    <input id="pw" type="password" placeholder="Admin password" autocomplete="current-password" />
    <button class="primary" id="loginBtn">进入</button>
    <div id="err"></div>
  </div>

  <div id="app" class="wrap" hidden>
    <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap;">
      <div>
        <h1>访问记录</h1>
        <p class="sub" id="siteName">Portfolio analytics</p>
      </div>
      <div class="row" style="margin:0;">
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

    <div class="panel" style="margin-top:22px;">
      <h2>渠道点击率</h2>
      <p class="hint">占比 = 点过该渠道的会话数 ÷ 总会话。LinkedIn / Email / CV / Scholar 等一眼可比。</p>
      <div id="channels"></div>
    </div>

    <div class="panel" style="margin-top:18px;">
      <h2>内容漏斗</h2>
      <div class="funnels" id="funnels"></div>
    </div>

    <div class="grid">
      <div class="panel">
        <h2>最近会话</h2>
        <div class="list" id="sessions"></div>
      </div>
      <div>
        <div class="panel">
          <h2>热门页面</h2>
          <div id="paths"></div>
        </div>
        <div class="panel" style="margin-top:18px;">
          <h2>热门点击</h2>
          <div id="clicks"></div>
        </div>
        <div class="panel" style="margin-top:18px;">
          <h2 id="detailTitle">会话轨迹</h2>
          <div id="detail" class="trail"><div class="empty">点左边一个会话，看页面和点击</div></div>
        </div>
      </div>
    </div>
  </div>

<script>
const KEY = 'pf_admin_password';
let who = 'all';
let selected = null;
let password = localStorage.getItem(KEY) || '';

const $ = (id) => document.getElementById(id);
const login = $('login');
const app = $('app');

async function api(path) {
  const res = await fetch(path, {
    headers: { Authorization: 'Bearer ' + password },
  });
  if (res.status === 401) throw new Error('密码不对');
  if (!res.ok) throw new Error('请求失败 ' + res.status);
  return res.json();
}

function fmt(ts) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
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

function renderBars(el, rows, opts) {
  if (!rows.length) {
    el.innerHTML = '<div class="empty">' + (opts.empty || '暂无') + '</div>';
    return;
  }
  const max = Math.max(1, ...rows.map((p) => p.count));
  el.innerHTML = rows.map((p) => (
    '<div class="bar"><div class="label">' + opts.label(p) + '</div>' +
    '<div class="fill' + (opts.click ? ' click' : '') + '" style="width:' + Math.round(p.count / max * 120) + 'px"></div>' +
    '<div class="count">' + p.count + '</div></div>'
  )).join('');
}

function renderChannels(list, sessionTotal) {
  const el = $('channels');
  if (!list || !list.length) {
    el.innerHTML = '<div class="empty">还没有渠道点击</div>';
    return;
  }
  const maxRate = Math.max(1, ...list.map((c) => c.rate));
  el.innerHTML = list.map((c) => (
    '<div class="channel">' +
      '<div class="channel-top">' +
        '<div class="channel-name">' + escapeHtml(c.label) + '</div>' +
        '<div class="channel-rate">' + c.rate + '%</div>' +
      '</div>' +
      '<div class="channel-meta">' + c.sessions + ' / ' + sessionTotal + ' 会话点过 · 共 ' + c.clicks + ' 次点击</div>' +
      '<div class="track"><span style="width:' + Math.round(c.rate / maxRate * 100) + '%"></span></div>' +
    '</div>'
  )).join('');
}

function renderFunnels(f, sessionTotal) {
  const el = $('funnels');
  if (!f) {
    el.innerHTML = '<div class="empty">暂无漏斗数据</div>';
    return;
  }
  el.innerHTML = [
    ['进 Papers 页', f.researchVisitors, f.researchRate, '占全部会话'],
    ['打开过论文', f.paperOpeners, f.paperOpenRate, '占进过 Papers 的会话'],
  ].map(([label, n, rate, hint]) => (
    '<div class="funnel">' +
      '<div class="n">' + rate + '%</div>' +
      '<div class="l">' + label + ' · ' + n + ' 人</div>' +
      '<div class="l">' + hint + (label.indexOf('Papers') >= 0 ? '（' + sessionTotal + '）' : '') + '</div>' +
    '</div>'
  )).join('');
}

function renderSummary(s) {
  $('siteName').textContent = s.siteName + ' · 更新于 ' + fmt(Date.now());
  $('cards').innerHTML = [
    ['总会话', s.sessions],
    ['别人', s.others],
    ['我自己', s.me],
    ['页面浏览', s.pageviews],
    ['点击', s.clicks || 0],
  ].map(([l, n]) => '<div class="card"><div class="n">' + n + '</div><div class="l">' + l + '</div></div>').join('');

  renderChannels(s.channelRates || [], s.sessions || 0);
  renderFunnels(s.funnels, s.sessions || 0);

  renderBars($('paths'), s.topPaths || [], {
    empty: '这段时间还没有页面浏览',
    label: (p) => '<code>' + escapeHtml(p.path) + '</code>',
  });

  renderBars($('clicks'), s.topClicks || [], {
    empty: '还没有点击记录',
    click: true,
    label: (p) => (
      '<span class="badge click">' + escapeHtml(p.name) + '</span> ' +
      escapeHtml(p.label || p.href || '')
    ),
  });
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
  $('detailTitle').textContent = '会话轨迹';
  $('detail').innerHTML = '<div class="empty">加载中…</div>';
  try {
    const data = await api('/api/session?id=' + encodeURIComponent(id));
    const timeline = data.timeline || [];
    $('detailTitle').textContent =
      (data.session.is_owner ? '我的轨迹' : '访客轨迹') +
      ' · ' + (data.pages || []).length + ' 页 · ' + (data.clicks || []).length + ' 点击';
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

async function load() {
  const days = $('range').value;
  const summary = await api('/api/summary?days=' + days + '&who=' + who);
  renderSummary(summary);
  const sessions = await api('/api/sessions?days=' + days + '&who=' + who + '&limit=40');
  renderSessions(sessions.sessions);
}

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
