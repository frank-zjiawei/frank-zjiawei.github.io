/** Manuscript request, email grant/deny, and private PDF delivery. */

export interface PaperEnv {
  DB: D1Database;
  PAPERS: KVNamespace;
  ALLOWED_ORIGINS: string;
  SITE_NAME: string;
  ADMIN_PASSWORD: string;
  NOTIFY_EMAIL: string;
  PUBLIC_BASE: string;
  MAIL_FROM: string;
  RESEND_API_KEY?: string;
}

const DAY = 24 * 60 * 60 * 1000;
const DOWNLOAD_DAYS = 14;

export const PAPER_FILES: Record<
  string,
  { key: string; title: string; open?: boolean }
> = {
  '1': {
    key: 'MultiAgent_AVI_ACMMM2026.pdf',
    title:
      'Multi-Agent Collaborative Learning with Multimodal Foundation Models for Cross-Modal AVI Assessment',
    open: true,
  },
  '2': {
    key: 'ActiveVideoAgent_IVMSP2026.pdf',
    title:
      'ActiveVideoAgent: Agent-Driven Spatio-Temporal Indexing for Long Video Reasoning',
    open: true,
  },
  '3': {
    key: 'DAS_DualRepresentation_DSIS2026.pdf',
    title:
      'Dynamics-Inspired Dual-Representation Learning for Distributed Acoustic Sensing Event Classification',
  },
  '4': {
    key: 'DAS_MultiScale_GCTransformer_DSIS2026.pdf',
    title:
      'Multi-Scale Signal Feature Fusion and Autoregressive Decoding for Event Classification in Distributed Acoustic Sensing',
  },
  '5': {
    key: 'Makerspace_SelfEfficacy_UnderReview.pdf',
    title:
      'Individual Differences in Makerspace Learning: Pose-Based Student Profiles and Their Relation to Self-Efficacy',
  },
  '6': {
    key: 'LifeMenu_EMNLP2026_UnderReview.pdf',
    title:
      'LifeMenu: A Lifestyle-Medicine-Oriented System for Menu-Grounded Restaurant Ordering',
  },
  '7': {
    key: 'Projective_Probing_ACL2027_Ready.pdf',
    title:
      'Projective Probing: Measuring Generative Fixation and Session-Level Diversity in Aligned Language Models',
  },
  '8': {
    key: 'PAFP_UncertaintyAwareFlowcharts.pdf',
    title:
      'Probabilities Belong in the Compiler: Uncertainty-Aware Flowcharts for LLM Agents',
  },
};

type RequestRow = {
  id: string;
  paper_id: number;
  paper_title: string;
  name: string;
  email: string;
  note: string | null;
  status: string;
  grant_token: string;
  deny_token: string;
  download_token: string | null;
  download_expires: number | null;
  created_at: number;
  decided_at: number | null;
};

function json(data: unknown, headers: HeadersInit, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

function token(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function baseUrl(req: Request, env: PaperEnv): string {
  const configured = (env.PUBLIC_BASE || '').replace(/\/$/, '');
  if (configured) return configured;
  return new URL(req.url).origin;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

async function sendMail(
  env: PaperEnv,
  to: string,
  subject: string,
  html: string,
): Promise<{ ok: boolean; error?: string }> {
  const key = env.RESEND_API_KEY || '';
  if (!key) return { ok: false, error: 'RESEND_API_KEY is not set' };
  const from = env.MAIL_FROM || 'Portfolio <onboarding@resend.com>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  if (!res.ok) {
    const detail = await res.text();
    return { ok: false, error: detail.slice(0, 400) };
  }
  return { ok: true };
}

async function approve(
  env: PaperEnv,
  req: Request,
  row: RequestRow,
): Promise<{ downloadUrl: string; mailed: boolean; mailError?: string }> {
  const downloadToken = row.download_token || token();
  const expires = Date.now() + DOWNLOAD_DAYS * DAY;
  await env.DB.prepare(
    `UPDATE paper_requests
     SET status = 'approved', download_token = ?, download_expires = ?, decided_at = ?
     WHERE id = ?`,
  )
    .bind(downloadToken, expires, Date.now(), row.id)
    .run();

  const downloadUrl = `${baseUrl(req, env)}/v1/paper-file?token=${downloadToken}`;
  const mailed = await sendMail(
    env,
    row.email,
    `PDF: ${row.paper_title}`,
    `<p>Hi ${escapeHtml(row.name)},</p>
     <p>Your request for <strong>${escapeHtml(row.paper_title)}</strong> was approved.</p>
     <p><a href="${downloadUrl}">Download the PDF</a></p>
     <p>This link works for ${DOWNLOAD_DAYS} days.</p>`,
  );
  return { downloadUrl, mailed: mailed.ok, mailError: mailed.error };
}

async function deny(env: PaperEnv, row: RequestRow): Promise<void> {
  await env.DB.prepare(
    `UPDATE paper_requests SET status = 'denied', decided_at = ? WHERE id = ?`,
  )
    .bind(Date.now(), row.id)
    .run();
  await sendMail(
    env,
    row.email,
    `Request update: ${row.paper_title}`,
    `<p>Hi ${escapeHtml(row.name)},</p>
     <p>The manuscript <strong>${escapeHtml(row.paper_title)}</strong> isn’t available to send right now.</p>`,
  );
}

function page(title: string, body: string): Response {
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"/>
     <meta name="viewport" content="width=device-width, initial-scale=1"/>
     <title>${escapeHtml(title)}</title>
     <style>
       body { font-family: Georgia, "Songti SC", serif; background:#0b0f14; color:#f4f4f5;
              max-width: 640px; margin: 12vh auto; padding: 0 20px; line-height: 1.5; }
       a { color: #5ed6aa; }
       code, .url { font-family: ui-monospace, monospace; font-size: 13px; word-break: break-all; }
       .card { border: 1px solid #243041; border-radius: 16px; padding: 24px; }
     </style>
     <div class="card"><h1>${escapeHtml(title)}</h1>${body}</div></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  );
}

export async function handlePaperRequest(
  req: Request,
  env: PaperEnv,
  cors: HeadersInit,
): Promise<Response> {
  let body: { paperId?: number | string; name?: string; email?: string; note?: string };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ ok: false, error: 'bad_json' }, cors, 400);
  }

  const paper = PAPER_FILES[String(body.paperId ?? '')];
  const name = String(body.name || '').trim().slice(0, 80);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 160);
  const note = body.note ? String(body.note).trim().slice(0, 500) : '';
  if (!paper) return json({ ok: false, error: 'unknown_paper' }, cors, 400);
  if (paper.open) return json({ ok: false, error: 'public_paper' }, cors, 400);
  if (name.length < 2) return json({ ok: false, error: 'bad_name' }, cors, 400);
  if (!validEmail(email)) return json({ ok: false, error: 'bad_email' }, cors, 400);

  const since = Date.now() - DAY;
  const recent = await env.DB.prepare(
    `SELECT id, status FROM paper_requests
     WHERE email = ? AND paper_id = ? AND created_at >= ?
     ORDER BY created_at DESC LIMIT 1`,
  )
    .bind(email, Number(body.paperId), since)
    .first<{ id: string; status: string }>();

  if (recent?.status === 'pending' || recent?.status === 'approved') {
    return json({ ok: true, duplicate: true, status: recent.status }, cors);
  }

  const id = token().slice(0, 16);
  const grantToken = token();
  const denyToken = token();
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO paper_requests
      (id, paper_id, paper_title, name, email, note, status, grant_token, deny_token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
  )
    .bind(id, Number(body.paperId), paper.title, name, email, note || null, grantToken, denyToken, now)
    .run();

  const origin = baseUrl(req, env);
  const grantUrl = `${origin}/v1/paper-grant?token=${grantToken}`;
  const denyUrl = `${origin}/v1/paper-deny?token=${denyToken}`;
  const notify = await sendMail(
    env,
    env.NOTIFY_EMAIL || 'frankwei312@gmail.com',
    `Paper request: ${paper.title}`,
    `<p><strong>${escapeHtml(name)}</strong> (${escapeHtml(email)}) requested a manuscript.</p>
     <p>${escapeHtml(paper.title)}</p>
     ${note ? `<p>Note: ${escapeHtml(note)}</p>` : ''}
     <p><a href="${grantUrl}">Grant and email the PDF</a></p>
     <p><a href="${denyUrl}">Decline</a></p>`,
  );

  return json({ ok: true, notified: notify.ok }, cors);
}

export async function handlePaperGrant(req: Request, env: PaperEnv): Promise<Response> {
  const tokenValue = new URL(req.url).searchParams.get('token') || '';
  const row = await env.DB.prepare(
    `SELECT * FROM paper_requests WHERE grant_token = ?`,
  )
    .bind(tokenValue)
    .first<RequestRow>();
  if (!row) return page('Not found', '<p>This approval link is not valid.</p>');
  if (row.status === 'denied') {
    return page('Already declined', '<p>This request was already declined.</p>');
  }
  const result = await approve(env, req, row);
  return page(
    'Access granted',
    `<p>Approved. ${escapeHtml(row.name)} (${escapeHtml(row.email)}) ${
      result.mailed ? 'was emailed the PDF link.' : 'was not emailed automatically.'
    }</p>
     ${
       result.mailError
         ? `<p>Mail error: ${escapeHtml(result.mailError)}</p>
            <p>Send this link yourself:</p><p class="url">${escapeHtml(result.downloadUrl)}</p>`
         : ''
     }`,
  );
}

export async function handlePaperDeny(req: Request, env: PaperEnv): Promise<Response> {
  const tokenValue = new URL(req.url).searchParams.get('token') || '';
  const row = await env.DB.prepare(
    `SELECT * FROM paper_requests WHERE deny_token = ?`,
  )
    .bind(tokenValue)
    .first<RequestRow>();
  if (!row) return page('Not found', '<p>This link is not valid.</p>');
  if (row.status === 'approved') {
    return page('Already approved', '<p>This request was already approved.</p>');
  }
  await deny(env, row);
  return page('Declined', `<p>Declined the request from ${escapeHtml(row.name)}.</p>`);
}

export async function handlePaperFile(req: Request, env: PaperEnv): Promise<Response> {
  const tokenValue = new URL(req.url).searchParams.get('token') || '';
  const row = await env.DB.prepare(
    `SELECT * FROM paper_requests WHERE download_token = ? AND status = 'approved'`,
  )
    .bind(tokenValue)
    .first<RequestRow>();
  if (!row || !row.download_expires || row.download_expires < Date.now()) {
    return page('Link expired', '<p>This download link is invalid or has expired. Request the paper again.</p>');
  }
  const paper = PAPER_FILES[String(row.paper_id)];
  if (!paper) return page('Missing paper', '<p>This manuscript is not on file.</p>');
  const bytes = await env.PAPERS.get(paper.key, 'arrayBuffer');
  if (!bytes) return page('Missing file', '<p>The PDF has not been uploaded yet.</p>');
  const filename = paper.key.replace(/"/g, '');
  return new Response(bytes, {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'private, no-store',
    },
  });
}

export async function listPaperRequests(env: PaperEnv): Promise<Response> {
  const rows = await env.DB.prepare(
    `SELECT id, paper_id, paper_title, name, email, note, status, created_at, decided_at
     FROM paper_requests
     ORDER BY created_at DESC
     LIMIT 80`,
  ).all();
  return json({ requests: rows.results || [] }, {});
}

export async function decidePaperRequest(
  req: Request,
  env: PaperEnv,
  action: 'grant' | 'deny',
): Promise<Response> {
  let body: { id?: string };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ error: 'bad_json' }, {}, 400);
  }
  const row = await env.DB.prepare(`SELECT * FROM paper_requests WHERE id = ?`)
    .bind(String(body.id || ''))
    .first<RequestRow>();
  if (!row) return json({ error: 'not_found' }, {}, 404);
  if (action === 'grant') {
    const result = await approve(env, req, row);
    return json({ ok: true, ...result }, {});
  }
  await deny(env, row);
  return json({ ok: true }, {});
}

export const REQUESTS_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Paper requests</title>
  <style>
    body { margin:0; font-family: "Libre Franklin", system-ui, sans-serif; background:#0b0f14; color:#f4f4f5; }
    .wrap { max-width: 880px; margin: 0 auto; padding: 28px 18px 64px; }
    h1 { font-family: Georgia, serif; font-weight: 400; }
    a { color:#5ed6aa; }
    .card { border:1px solid #243041; border-radius:16px; padding:14px 16px; margin-top:12px; }
    .meta { color:#a1a1aa; font-size:13px; }
    button { font:inherit; border-radius:999px; border:1px solid #243041; background:#121820; color:#f4f4f5; padding:8px 14px; cursor:pointer; }
    button.ok { border-color:#5ed6aa; color:#5ed6aa; }
    .row { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
    input { font:inherit; width:100%; padding:10px 12px; border-radius:12px; border:1px solid #243041; background:#121820; color:#f4f4f5; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Paper requests</h1>
    <p class="meta"><a href="/admin">← Dashboard</a></p>
    <div id="login">
      <input id="pw" type="password" placeholder="Admin password"/>
      <div class="row"><button class="ok" id="go">Enter</button></div>
    </div>
    <div id="list"></div>
  </div>
<script>
const KEY = 'pf_admin_password';
let password = localStorage.getItem(KEY) || '';
const $ = (id) => document.getElementById(id);
async function api(path, opts) {
  const res = await fetch(path, { ...opts, headers: { Authorization: 'Bearer ' + password, 'content-type': 'application/json' } });
  if (res.status === 401) throw new Error('bad password');
  return res.json();
}
function fmt(ts) { return new Date(ts).toLocaleString(); }
async function load() {
  $('login').hidden = true;
  const data = await api('/api/paper-requests');
  $('list').innerHTML = (data.requests || []).map((r) => (
    '<div class="card"><strong>' + esc(r.name) + '</strong> · ' + esc(r.email) +
    '<div class="meta">' + esc(r.paper_title) + '</div>' +
    '<div class="meta">' + esc(r.status) + ' · ' + fmt(r.created_at) + (r.note ? ' · ' + esc(r.note) : '') + '</div>' +
    (r.status === 'pending'
      ? '<div class="row"><button class="ok" data-grant="' + r.id + '">Grant & email PDF</button><button data-deny="' + r.id + '">Decline</button></div>'
      : '') +
    '</div>'
  )).join('') || '<p class="meta">No requests yet.</p>';
  $('list').querySelectorAll('[data-grant]').forEach((b) => b.onclick = () => act('/api/paper-grant', b.dataset.grant));
  $('list').querySelectorAll('[data-deny]').forEach((b) => b.onclick = () => act('/api/paper-deny', b.dataset.deny));
}
async function act(path, id) {
  const data = await api(path, { method: 'POST', body: JSON.stringify({ id }) });
  if (data && data.downloadUrl && !data.mailed) {
    alert('已批准，但邮件没发出去。请把这个链接发给对方：\\n' + data.downloadUrl);
  }
  load();
}
function esc(s) { return String(s||'').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
$('go').onclick = async () => { password = $('pw').value.trim(); localStorage.setItem(KEY, password); try { await load(); } catch (e) { alert(e.message); } };
if (password) load().catch(() => { password = ''; });
</script>
</body></html>`;
