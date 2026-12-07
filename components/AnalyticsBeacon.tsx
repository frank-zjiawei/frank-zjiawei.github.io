'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Lightweight analytics beacon for the Cloudflare Worker.
 *
 * Tracks:
 *   - pageviews (path + hash, so /research/#paper-5 is visible)
 *   - clicks on links / buttons / [data-track]
 *   - explicit paper opens via trackClick('paper_open', …)
 *
 * Owner claiming: open once with ?__owner=<OWNER_TOKEN>
 * Clear with ?__owner=0
 */

const ENDPOINT = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT || '';
const OWNER_TOKEN = process.env.NEXT_PUBLIC_ANALYTICS_OWNER_TOKEN || '';

const SESSION_KEY = 'pf_sid';
const OWNER_KEY = 'pf_owner';
const OWNER_TOKEN_KEY = 'pf_owner_token';

type ClickPayload = {
  name: string;
  label?: string;
  href?: string;
};

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function getSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = randomId();
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return randomId();
  }
}

function readOwnerFlag(): boolean {
  try {
    return localStorage.getItem(OWNER_KEY) === '1';
  } catch {
    return false;
  }
}

function applyOwnerClaim(raw: string | null) {
  if (raw == null) return;
  try {
    if (raw === '0' || raw === 'false' || raw === '') {
      localStorage.removeItem(OWNER_KEY);
      localStorage.removeItem(OWNER_TOKEN_KEY);
      return;
    }
    if (!OWNER_TOKEN || raw === OWNER_TOKEN) {
      localStorage.setItem(OWNER_KEY, '1');
      localStorage.setItem(OWNER_TOKEN_KEY, raw);
    }
  } catch {
    // ignore
  }
}

function ownerFields() {
  const isOwner = readOwnerFlag();
  let ownerToken: string | undefined;
  try {
    ownerToken = localStorage.getItem(OWNER_TOKEN_KEY) || undefined;
  } catch {
    ownerToken = undefined;
  }
  return {
    isOwner,
    ownerToken: isOwner ? ownerToken : undefined,
  };
}

function currentPath(pathname: string, searchParams?: URLSearchParams | null) {
  let q = '';
  if (searchParams) {
    const sp = new URLSearchParams(searchParams.toString());
    sp.delete('__owner');
    const s = sp.toString();
    if (s) q = `?${s}`;
  }
  const hash =
    typeof window !== 'undefined' && window.location.hash
      ? window.location.hash
      : '';
  return `${pathname || '/'}${q}${hash}`;
}

function post(payload: Record<string, unknown>) {
  if (!ENDPOINT) return;
  const body = JSON.stringify({
    sessionId: getSessionId(),
    ...ownerFields(),
    locale:
      typeof document !== 'undefined'
        ? document.documentElement.dataset.locale ||
          document.documentElement.lang ||
          undefined
        : undefined,
    ts: Date.now(),
    ...payload,
  });
  const url = `${ENDPOINT.replace(/\/$/, '')}/v1/event`;

  fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain;charset=UTF-8' },
    body,
    keepalive: true,
    mode: 'cors',
  }).catch(() => {
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }));
      }
    } catch {
      // never break the page
    }
  });
}

function sendPageview(path: string, title: string) {
  post({
    type: 'pageview',
    path,
    title,
    referrer:
      typeof document !== 'undefined' ? document.referrer || undefined : undefined,
  });
}

/** Public helper for explicit UI events (paper open, custom CTAs). */
export function trackClick(name: string, extra: Omit<ClickPayload, 'name'> = {}) {
  if (!ENDPOINT || typeof window === 'undefined') return;
  const label = (extra.label || '').trim().slice(0, 200) || undefined;
  const href = (extra.href || '').trim().slice(0, 400) || undefined;
  post({
    type: 'click',
    name: name.slice(0, 64),
    label,
    href,
    path: `${window.location.pathname}${window.location.hash}`,
  });
}

function cleanLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 160);
}

function inferClick(target: EventTarget | null): ClickPayload | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>('a,button,[data-track],summary');
  if (!el) return null;

  // Ignore pure UI chrome that would drown the signal.
  const track = el.getAttribute('data-track');
  if (track === 'ignore') return null;
  if (
    el.closest('[data-site-nav="true"]') &&
    !track &&
    el.tagName !== 'A'
  ) {
    // nav buttons like theme/locale — skip unless explicitly tagged
    if (el.tagName === 'BUTTON' && !track) return null;
  }

  const href =
    (el instanceof HTMLAnchorElement && el.href) ||
    el.getAttribute('href') ||
    el.getAttribute('data-track-href') ||
    undefined;

  const label =
    el.getAttribute('data-track-label') ||
    el.getAttribute('aria-label') ||
    cleanLabel(el.textContent || '') ||
    undefined;

  if (track) return { name: track, label, href };

  if (el instanceof HTMLAnchorElement || el.tagName === 'A') {
    const h = href || '';
    if (h.includes('/cv/') || /\/Jiawei_Zhang_CV/i.test(h)) {
      return { name: 'cv_download', label, href: h };
    }
    if (h.includes('/papers/') || (/\.pdf($|\?)/i.test(h) && !h.includes('/cv/'))) {
      return { name: 'pdf', label, href: h };
    }
    if (h.includes('#paper-')) {
      return { name: 'paper_link', label, href: h };
    }
    if (/^https?:/i.test(h) && !h.includes('frank-zjiawei.github.io')) {
      return { name: 'outbound', label, href: h };
    }
    return { name: 'link', label, href: h };
  }

  if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') {
    return { name: 'button', label, href };
  }

  return null;
}

export function AnalyticsBeacon() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    applyOwnerClaim(searchParams.get('__owner'));
  }, [searchParams]);

  useEffect(() => {
    if (!ENDPOINT) return;
    sendPageview(
      currentPath(pathname, searchParams),
      document.title || '',
    );
  }, [pathname, searchParams]);

  // Hash-only changes (e.g. #paper-5) are not pathname updates.
  useEffect(() => {
    if (!ENDPOINT) return;
    const onHash = () => {
      sendPageview(
        `${window.location.pathname}${window.location.hash}`,
        document.title || '',
      );
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!ENDPOINT) return;
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return; // left click only
      const payload = inferClick(event.target);
      if (!payload) return;
      trackClick(payload.name, {
        label: payload.label,
        href: payload.href,
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return null;
}
