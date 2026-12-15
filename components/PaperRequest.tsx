'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { Publication } from '@/content/publications';
import { useTx } from '@/components/LocaleText';

const ENDPOINT = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT || '';

export function PaperRequest({
  pub,
  onClose,
}: {
  pub: Publication | null;
  onClose: () => void;
}) {
  const { t } = useTx();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pub) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pub, onClose]);

  if (!pub) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ENDPOINT) {
      setStatus('error');
      setError(t('Request service is not configured.', '申请服务还没接上。'));
      return;
    }
    setStatus('sending');
    setError('');
    try {
      const res = await fetch(`${ENDPOINT.replace(/\/$/, '')}/v1/paper-request`, {
        method: 'POST',
        headers: { 'content-type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          paperId: pub!.id,
          name,
          email,
          note,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; duplicate?: boolean };
      if (!res.ok || !data.ok) {
        setStatus('error');
        setError(
          data.error === 'bad_email'
            ? t('Enter a valid email.', '请填写有效邮箱。')
            : t('Could not send the request.', '申请没有发出去。'),
        );
        return;
      }
      setStatus('sent');
    } catch {
      setStatus('error');
      setError(t('Could not send the request.', '申请没有发出去。'));
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label={t('Close', '关闭')}
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-[0_24px_60px_-24px_rgb(var(--shadow)/0.55)]"
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-fg-dim">
          {t('Request manuscript', '申请全文')}
        </p>
        <h2 className="mt-2 font-serif text-2xl leading-snug text-fg">{pub.shortTitle}</h2>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">
          {t(
            'Leave your name and email. If the request is approved, the PDF is emailed to you.',
            '留下姓名和邮箱。批准后，PDF 会发到这个邮箱。',
          )}
        </p>

        {status === 'sent' ? (
          <p className="mt-6 text-sm leading-relaxed text-fg">
            {t(
              'Request received. You will get the PDF by email if it is approved.',
              '已收到申请。若获批准，PDF 会发到你的邮箱。',
            )}
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            <label className="block">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-fg-dim">
                {t('Name', '姓名')}
              </span>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-surface-2 px-3 py-2 text-sm text-fg outline-none focus:border-accent"
              />
            </label>
            <label className="block">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-fg-dim">
                {t('Email', '邮箱')}
              </span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-surface-2 px-3 py-2 text-sm text-fg outline-none focus:border-accent"
              />
            </label>
            <label className="block">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-fg-dim">
                {t('Note (optional)', '备注（可选）')}
              </span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="mt-1 w-full resize-none rounded-xl border border-hairline bg-surface-2 px-3 py-2 text-sm text-fg outline-none focus:border-accent"
              />
            </label>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-[11px] uppercase tracking-[0.16em] text-fg-muted"
          >
            {t('Close', '关闭')}
          </button>
          {status !== 'sent' ? (
            <button
              type="submit"
              disabled={status === 'sending'}
              className="rounded-full bg-accent px-4 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-accent-fg disabled:opacity-60"
            >
              {status === 'sending' ? t('Sending…', '发送中…') : t('Request PDF', '申请 PDF')}
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
