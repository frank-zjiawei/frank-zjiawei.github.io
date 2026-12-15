import { ADMIN_HTML } from './adminHtml';
import {
  REQUESTS_HTML,
  decidePaperRequest,
  handlePaperDeny,
  handlePaperFile,
  handlePaperGrant,
  handlePaperRequest,
  listPaperRequests,
} from './papers';

export interface Env {
  DB: D1Database;
  PAPERS: KVNamespace;
  ALLOWED_ORIGINS: string;
  SITE_NAME: string;
  ADMIN_PASSWORD: string;
  OWNER_TOKEN: string;
  NOTIFY_EMAIL: string;
  PUBLIC_BASE: string;
  MAIL_FROM: string;
  RESEND_API_KEY?: string;
}

type Who = 'all' | 'me' | 'others';

interface EventBody {
  type?: 'pageview' | 'click';
  sessionId?: string;
  path?: string;
  title?: string;
  referrer?: string;
  locale?: string;
  isOwner?: boolean;
  ownerToken?: string;
  ts?: number;
  name?: string;
  label?: string;
  href?: string;
}

const json = (data: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(data), {
    ...init,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...(init.headers || {}),
    },
  });

function allowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(req: Request, env: Env): HeadersInit {
  const origin = req.headers.get('Origin') || '';
  const allow = allowedOrigins(env);
  const ok = allow.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : allow[0] || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function isAuthed(req: Request, env: Env): boolean {
  const header = req.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  return Boolean(env.ADMIN_PASSWORD) && token === env.ADMIN_PASSWORD;
}

function clampPath(path: string): string {
  // Keep hash fragments (paper ids); drop query string noise.
  const [beforeHash, hash = ''] = path.split('#');
  const cleaned = (beforeHash.split('?')[0] || '/') + (hash ? `#${hash}` : '');
  return cleaned.slice(0, 240) || '/';
}

function daysAgoMs(days: number): number {
  return Date.now() - days * 24 * 60 * 60 * 1000;
}

function parseWho(value: string | null): Who {
  if (value === 'me' || value === 'others') return value;
  return 'all';
}

function ownerFilter(who: Who): string {
  if (who === 'me') return 'AND s.is_owner = 1';
  if (who === 'others') return 'AND s.is_owner = 0';
  return '';
}

async function touchSession(
  env: Env,
  sessionId: string,
  now: number,
  claimed: boolean,
  referrer: string | null,
  locale: string | null,
  country: string | null,
  uaHash: string | null,
  bumpPage: boolean,
) {
  const existing = await env.DB.prepare(
    'SELECT id, is_owner, page_count FROM sessions WHERE id = ?',
  )
    .bind(sessionId)
    .first<{ id: string; is_owner: number; page_count: number }>();

  if (!existing) {
    await env.DB.prepare(
      `INSERT INTO sessions
        (id, is_owner, first_seen, last_seen, page_count, referrer, locale, ua_hash, country)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        sessionId,
        claimed ? 1 : 0,
        now,
        now,
        bumpPage ? 1 : 0,
        referrer,
        locale,
        uaHash,
        country,
      )
      .run();
    return;
  }

  const isOwner = existing.is_owner || (claimed ? 1 : 0);
  if (bumpPage) {
    await env.DB.prepare(
      `UPDATE sessions
       SET last_seen = ?, page_count = page_count + 1, is_owner = ?,
           locale = COALESCE(?, locale),
           referrer = COALESCE(referrer, ?)
       WHERE id = ?`,
    )
      .bind(now, isOwner, locale, referrer, sessionId)
      .run();
  } else {
    await env.DB.prepare(
      `UPDATE sessions
       SET last_seen = ?, is_owner = ?,
           locale = COALESCE(?, locale)
       WHERE id = ?`,
    )
      .bind(now, isOwner, locale, sessionId)
      .run();
  }
}

async function handleEvent(req: Request, env: Env): Promise<Response> {
  const headers = corsHeaders(req, env);
  let body: EventBody;
  try {
    const raw = await req.text();
    body = JSON.parse(raw) as EventBody;
  } catch {
    return json({ ok: false, error: 'bad_json' }, { status: 400, headers });
  }

  const sessionId = String(body.sessionId || '').slice(0, 64);
  if (!sessionId || sessionId.length < 8) {
    return json({ ok: false, error: 'bad_session' }, { status: 400, headers });
  }

  const type = body.type === 'click' ? 'click' : 'pageview';
  const now = Number(body.ts) || Date.now();
  const referrer = body.referrer ? String(body.referrer).slice(0, 400) : null;
  const locale = body.locale ? String(body.locale).slice(0, 32) : null;
  const claimed =
    Boolean(body.isOwner) &&
    Boolean(env.OWNER_TOKEN) &&
    body.ownerToken === env.OWNER_TOKEN;
  const country = req.cf?.country ? String(req.cf.country) : null;
  const ua = req.headers.get('User-Agent') || '';
  const uaHash = ua ? await shaShort(ua) : null;
  const path = clampPath(String(body.path || '/'));

  if (type === 'click') {
    const name = String(body.name || 'click').slice(0, 64);
    const label = body.label ? String(body.label).slice(0, 200) : null;
    const href = body.href ? String(body.href).slice(0, 400) : null;

    await touchSession(
      env,
      sessionId,
      now,
      claimed,
      referrer,
      locale,
      country,
      uaHash,
      false,
    );

    await env.DB.prepare(
      `INSERT INTO clicks (session_id, name, label, href, path, ts)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(sessionId, name, label, href, path, now)
      .run();

    return json({ ok: true }, { headers });
  }

  const title = body.title ? String(body.title).slice(0, 200) : null;

  await touchSession(
    env,
    sessionId,
    now,
    claimed,
    referrer,
    locale,
    country,
    uaHash,
    true,
  );

  await env.DB.prepare(
    `INSERT INTO pageviews (session_id, path, title, referrer, locale, ts)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(sessionId, path, title, referrer, locale, now)
    .run();

  return json({ ok: true }, { headers });
}

async function shaShort(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)]
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function summary(env: Env, days: number, who: Who) {
  const since = daysAgoMs(days);
  const filter = ownerFilter(who);

  const sessions = await env.DB.prepare(
    `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN is_owner = 1 THEN 1 ELSE 0 END) AS me,
        SUM(CASE WHEN is_owner = 0 THEN 1 ELSE 0 END) AS others
      FROM sessions s
      WHERE last_seen >= ? ${filter.replaceAll('s.', '')}`,
  )
    .bind(since)
    .first<{ total: number; me: number; others: number }>();

  const pageviews = await env.DB.prepare(
    `SELECT COUNT(*) AS n
     FROM pageviews p
     JOIN sessions s ON s.id = p.session_id
     WHERE p.ts >= ? ${filter}`,
  )
    .bind(since)
    .first<{ n: number }>();

  const clicks = await env.DB.prepare(
    `SELECT COUNT(*) AS n
     FROM clicks c
     JOIN sessions s ON s.id = c.session_id
     WHERE c.ts >= ? ${filter}`,
  )
    .bind(since)
    .first<{ n: number }>();

  const topPaths = await env.DB.prepare(
    `SELECT p.path AS path, COUNT(*) AS count
     FROM pageviews p
     JOIN sessions s ON s.id = p.session_id
     WHERE p.ts >= ? ${filter}
     GROUP BY p.path
     ORDER BY count DESC
     LIMIT 12`,
  )
    .bind(since)
    .all<{ path: string; count: number }>();

  const topClicks = await env.DB.prepare(
    `SELECT
        c.name AS name,
        COALESCE(c.label, c.href, c.name) AS label,
        c.href AS href,
        COUNT(*) AS count
     FROM clicks c
     JOIN sessions s ON s.id = c.session_id
     WHERE c.ts >= ? ${filter}
     GROUP BY c.name, COALESCE(c.label, c.href, c.name), c.href
     ORDER BY count DESC
     LIMIT 12`,
  )
    .bind(since)
    .all<{ name: string; label: string; href: string | null; count: number }>();

  // Raw click rows for channel rollups (small window; free-tier friendly).
  const clickRows = await env.DB.prepare(
    `SELECT c.session_id AS session_id, c.name AS name, c.label AS label, c.href AS href
     FROM clicks c
     JOIN sessions s ON s.id = c.session_id
     WHERE c.ts >= ? ${filter}
     LIMIT 5000`,
  )
    .bind(since)
    .all<{
      session_id: string;
      name: string;
      label: string | null;
      href: string | null;
    }>();

  const sessionTotal = sessions?.total || 0;
  const channelRates = buildChannelRates(clickRows.results || [], sessionTotal);

  const researchVisitors = await env.DB.prepare(
    `SELECT COUNT(DISTINCT p.session_id) AS n
     FROM pageviews p
     JOIN sessions s ON s.id = p.session_id
     WHERE p.ts >= ? ${filter}
       AND (p.path = '/research' OR p.path = '/research/' OR p.path LIKE '/research/#%')`,
  )
    .bind(since)
    .first<{ n: number }>();

  const paperOpeners = await env.DB.prepare(
    `SELECT COUNT(DISTINCT c.session_id) AS n
     FROM clicks c
     JOIN sessions s ON s.id = c.session_id
     WHERE c.ts >= ? ${filter} AND c.name = 'paper_open'`,
  )
    .bind(since)
    .first<{ n: number }>();

  const researchN = researchVisitors?.n || 0;
  const paperN = paperOpeners?.n || 0;

  const pageByDay = await env.DB.prepare(
    `SELECT date(p.ts / 1000, 'unixepoch') AS day, COUNT(*) AS count
     FROM pageviews p
     JOIN sessions s ON s.id = p.session_id
     WHERE p.ts >= ? ${filter}
     GROUP BY day
     ORDER BY day`,
  )
    .bind(since)
    .all<{ day: string; count: number }>();

  const clickByDay = await env.DB.prepare(
    `SELECT date(c.ts / 1000, 'unixepoch') AS day, COUNT(*) AS count
     FROM clicks c
     JOIN sessions s ON s.id = c.session_id
     WHERE c.ts >= ? ${filter}
     GROUP BY day
     ORDER BY day`,
  )
    .bind(since)
    .all<{ day: string; count: number }>();

  const sessionByDay = await env.DB.prepare(
    `SELECT date(s.first_seen / 1000, 'unixepoch') AS day, COUNT(*) AS count
     FROM sessions s
     WHERE s.first_seen >= ? ${filter}
     GROUP BY day
     ORDER BY day`,
  )
    .bind(since)
    .all<{ day: string; count: number }>();

  const countries = await env.DB.prepare(
    `SELECT COALESCE(NULLIF(country, ''), 'Unknown') AS country, COUNT(*) AS count
     FROM sessions s
     WHERE last_seen >= ? ${filter.replaceAll('s.', '')}
     GROUP BY country
     ORDER BY count DESC
     LIMIT 8`,
  )
    .bind(since)
    .all<{ country: string; count: number }>();

  const topPapers = await env.DB.prepare(
    `SELECT COALESCE(c.label, c.href, 'paper') AS label, COUNT(*) AS count
     FROM clicks c
     JOIN sessions s ON s.id = c.session_id
     WHERE c.ts >= ? ${filter} AND c.name = 'paper_open'
     GROUP BY COALESCE(c.label, c.href, 'paper')
     ORDER BY count DESC
     LIMIT 8`,
  )
    .bind(since)
    .all<{ label: string; count: number }>();

  const timeseries = fillDailySeries(days, {
    pageviews: pageByDay.results || [],
    clicks: clickByDay.results || [],
    sessions: sessionByDay.results || [],
  });

  return {
    siteName: env.SITE_NAME || 'Portfolio',
    days,
    who,
    sessions: sessionTotal,
    me: sessions?.me || 0,
    others: sessions?.others || 0,
    pageviews: pageviews?.n || 0,
    clicks: clicks?.n || 0,
    topPaths: topPaths.results || [],
    topClicks: topClicks.results || [],
    channelRates,
    countries: countries.results || [],
    topPapers: topPapers.results || [],
    timeseries,
    funnels: {
      researchVisitors: researchN,
      paperOpeners: paperN,
      researchRate: ratePct(researchN, sessionTotal),
      paperOpenRate: ratePct(paperN, researchN || sessionTotal),
      stages: [
        { id: 'sessions', label: 'Sessions', value: sessionTotal },
        { id: 'research', label: 'Visited Papers', value: researchN },
        { id: 'paper_open', label: 'Opened a paper', value: paperN },
      ],
    },
  };
}

function fillDailySeries(
  days: number,
  raw: {
    pageviews: { day: string; count: number }[];
    clicks: { day: string; count: number }[];
    sessions: { day: string; count: number }[];
  },
) {
  const labels: string[] = [];
  const pageviews: number[] = [];
  const clicks: number[] = [];
  const sessions: number[] = [];
  const pv = new Map(raw.pageviews.map((r) => [r.day, r.count]));
  const ck = new Map(raw.clicks.map((r) => [r.day, r.count]));
  const ss = new Map(raw.sessions.map((r) => [r.day, r.count]));

  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    labels.push(key.slice(5)); // MM-DD
    pageviews.push(pv.get(key) || 0);
    clicks.push(ck.get(key) || 0);
    sessions.push(ss.get(key) || 0);
  }

  return { labels, pageviews, clicks, sessions };
}

type ClickRow = {
  session_id: string;
  name: string;
  label: string | null;
  href: string | null;
};

type ChannelDef = {
  id: string;
  label: string;
  match: (row: ClickRow) => boolean;
};

const CHANNELS: ChannelDef[] = [
  {
    id: 'linkedin',
    label: 'LinkedIn',
    match: (r) => /linkedin/i.test(`${r.href || ''} ${r.label || ''}`),
  },
  {
    id: 'email',
    label: 'Email',
    match: (r) =>
      /^mailto:/i.test(r.href || '') || /^email$/i.test((r.label || '').trim()),
  },
  {
    id: 'scholar',
    label: 'Google Scholar',
    match: (r) => /scholar\.google|google scholar/i.test(`${r.href || ''} ${r.label || ''}`),
  },
  {
    id: 'github',
    label: 'GitHub',
    match: (r) => /github\.com|^\s*github\s*$/i.test(`${r.href || ''} ${r.label || ''}`),
  },
  {
    id: 'instagram',
    label: 'Instagram',
    match: (r) => /instagram/i.test(`${r.href || ''} ${r.label || ''}`),
  },
  {
    id: 'cv',
    label: 'CV download',
    match: (r) =>
      r.name === 'cv_download' ||
      /\/cv\//i.test(r.href || '') ||
      /\bcv\b/i.test(r.label || ''),
  },
  {
    id: 'pdf',
    label: 'Paper PDF',
    match: (r) =>
      r.name === 'pdf' ||
      (/\/papers\//i.test(r.href || '') && /\.pdf/i.test(r.href || '')),
  },
  {
    id: 'paper_open',
    label: 'Open paper',
    match: (r) => r.name === 'paper_open',
  },
];

function ratePct(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

function buildChannelRates(rows: ClickRow[], sessionTotal: number) {
  return CHANNELS.map((ch) => {
    const matched = rows.filter(ch.match);
    const clicks = matched.length;
    const uniqueSessions = new Set(matched.map((r) => r.session_id)).size;
    return {
      id: ch.id,
      label: ch.label,
      clicks,
      sessions: uniqueSessions,
      rate: ratePct(uniqueSessions, sessionTotal),
    };
  }).sort((a, b) => b.rate - a.rate || b.clicks - a.clicks);
}

async function listSessions(env: Env, days: number, who: Who, limit: number) {
  const since = daysAgoMs(days);
  const filter = ownerFilter(who);
  const rows = await env.DB.prepare(
    `SELECT id, is_owner, first_seen, last_seen, page_count, referrer, locale, country
     FROM sessions s
     WHERE last_seen >= ? ${filter}
     ORDER BY last_seen DESC
     LIMIT ?`,
  )
    .bind(since, limit)
    .all<{
      id: string;
      is_owner: number;
      first_seen: number;
      last_seen: number;
      page_count: number;
      referrer: string | null;
      locale: string | null;
      country: string | null;
    }>();

  const sessions = [];
  for (const s of rows.results || []) {
    const paths = await env.DB.prepare(
      `SELECT path FROM pageviews
       WHERE session_id = ?
       ORDER BY ts ASC
       LIMIT 20`,
    )
      .bind(s.id)
      .all<{ path: string }>();

    const clickCount = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM clicks WHERE session_id = ?`,
    )
      .bind(s.id)
      .first<{ n: number }>();

    sessions.push({
      ...s,
      is_owner: Boolean(s.is_owner),
      click_count: clickCount?.n || 0,
      paths: [...new Set((paths.results || []).map((p) => p.path))],
    });
  }
  return { sessions };
}

async function sessionDetail(env: Env, id: string) {
  const session = await env.DB.prepare(
    `SELECT id, is_owner, first_seen, last_seen, page_count, referrer, locale, country
     FROM sessions WHERE id = ?`,
  )
    .bind(id)
    .first();

  if (!session) return null;

  const pages = await env.DB.prepare(
    `SELECT path, title, referrer, locale, ts
     FROM pageviews
     WHERE session_id = ?
     ORDER BY ts ASC
     LIMIT 200`,
  )
    .bind(id)
    .all();

  const clicks = await env.DB.prepare(
    `SELECT name, label, href, path, ts
     FROM clicks
     WHERE session_id = ?
     ORDER BY ts ASC
     LIMIT 300`,
  )
    .bind(id)
    .all();

  const timeline = [
    ...(pages.results || []).map((p) => ({ kind: 'page' as const, ...p })),
    ...(clicks.results || []).map((c) => ({ kind: 'click' as const, ...c })),
  ].sort((a, b) => a.ts - b.ts);

  return {
    session: {
      ...session,
      is_owner: Boolean((session as { is_owner: number }).is_owner),
    },
    pages: pages.results || [],
    clicks: clicks.results || [],
    timeline,
  };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(req, env) });
    }

    if (req.method === 'POST' && pathname === '/v1/event') {
      return handleEvent(req, env);
    }

    if (req.method === 'POST' && pathname === '/v1/paper-request') {
      return handlePaperRequest(req, env, corsHeaders(req, env));
    }
    if (req.method === 'GET' && pathname === '/v1/paper-grant') {
      return handlePaperGrant(req, env);
    }
    if (req.method === 'GET' && pathname === '/v1/paper-deny') {
      return handlePaperDeny(req, env);
    }
    if (req.method === 'GET' && pathname === '/v1/paper-file') {
      return handlePaperFile(req, env);
    }
    if (pathname === '/admin/requests') {
      return new Response(REQUESTS_HTML, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
        },
      });
    }

    if (pathname === '/' || pathname === '/admin' || pathname === '/admin/') {
      return new Response(ADMIN_HTML, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
        },
      });
    }

    if (pathname.startsWith('/api/')) {
      if (!isAuthed(req, env)) {
        return json({ error: 'unauthorized' }, { status: 401 });
      }
      const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days') || 7)));
      const who = parseWho(url.searchParams.get('who'));

      if (pathname === '/api/summary') {
        return json(await summary(env, days, who));
      }
      if (pathname === '/api/sessions') {
        const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 40)));
        return json(await listSessions(env, days, who, limit));
      }
      if (pathname === '/api/session') {
        const id = url.searchParams.get('id') || '';
        const detail = await sessionDetail(env, id);
        if (!detail) return json({ error: 'not_found' }, { status: 404 });
        return json(detail);
      }
      if (pathname === '/api/paper-requests' && req.method === 'GET') {
        return listPaperRequests(env);
      }
      if (pathname === '/api/paper-grant' && req.method === 'POST') {
        return decidePaperRequest(req, env, 'grant');
      }
      if (pathname === '/api/paper-deny' && req.method === 'POST') {
        return decidePaperRequest(req, env, 'deny');
      }
      return json({ error: 'not_found' }, { status: 404 });
    }

    return json({ ok: true, service: 'portfolio-analytics' });
  },
};
