'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Lightweight pageview beacon for the Cloudflare analytics Worker.
 *
 * Owner claiming: open the site once with
 *   ?__owner=<OWNER_TOKEN>
 * That stores a local flag so your own visits are tagged as "me".
 * Clear with ?__owner=0
 *
 * Endpoint and tokens come from NEXT_PUBLIC_ANALYTICS_* env vars at
 * build time. If the endpoint is missing, this component is a no-op.
 */

const ENDPOINT = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT || '';
const OWNER_TOKEN = process.env.NEXT_PUBLIC_ANALYTICS_OWNER_TOKEN || '';

const SESSION_KEY = 'pf_sid';
const OWNER_KEY = 'pf_owner';
const OWNER_TOKEN_KEY = 'pf_owner_token';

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
    // Only accept the real token (or any non-empty value while the public
    // token is not configured yet during local testing).
    if (!OWNER_TOKEN || raw === OWNER_TOKEN) {
      localStorage.setItem(OWNER_KEY, '1');
      localStorage.setItem(OWNER_TOKEN_KEY, raw);
    }
  } catch {
    // ignore storage failures
  }
}

function send(path: string, title: string) {
  if (!ENDPOINT) return;

  const isOwner = readOwnerFlag();
  let ownerToken: string | undefined;
  try {
    ownerToken = localStorage.getItem(OWNER_TOKEN_KEY) || undefined;
  } catch {
    ownerToken = undefined;
  }

  const payload = {
    sessionId: getSessionId(),
    path,
    title,
    referrer: typeof document !== 'undefined' ? document.referrer || undefined : undefined,
    locale:
      typeof document !== 'undefined'
        ? document.documentElement.dataset.locale ||
          document.documentElement.lang ||
          undefined
        : undefined,
    isOwner,
    ownerToken: isOwner ? ownerToken : undefined,
    ts: Date.now(),
  };

  const body = JSON.stringify(payload);
  const url = `${ENDPOINT.replace(/\/$/, '')}/v1/event`;

  // Prefer fetch: sendBeacon + application/json is cross-origin and
  // often fails CORS silently (returns true, then drops the request).
  // text/plain avoids a preflight when we do fall back to sendBeacon.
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
      // analytics must never break the page
    }
  });
}

export function AnalyticsBeacon() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    applyOwnerClaim(searchParams.get('__owner'));
  }, [searchParams]);

  useEffect(() => {
    if (!ENDPOINT) return;
    const path =
      pathname +
      (searchParams.toString()
        ? // strip the owner claim param from what we store
          (() => {
            const sp = new URLSearchParams(searchParams.toString());
            sp.delete('__owner');
            const q = sp.toString();
            return q ? `?${q}` : '';
          })()
        : '');
    send(path || '/', document.title || '');
  }, [pathname, searchParams]);

  return null;
}
