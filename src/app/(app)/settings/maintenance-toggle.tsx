'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { Maintenance } from '@/lib/maintenance';

// datetime-local needs local time without a zone.
const toLocal = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function MaintenanceToggle({ initial }: { initial: Maintenance }) {
  const router = useRouter();
  const [message, setMessage] = useState(initial.message ?? '');
  const [until, setUntil] = useState(toLocal(initial.until));
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const on = initial.enabled;

  async function save(enabled: boolean) {
    setBusy(true); setError('');
    const { error: err } = await createClient().rpc('set_maintenance', {
      p_enabled: enabled,
      p_message: message.trim() || null,
      p_until: enabled && until ? new Date(until).toISOString() : null,
    });
    setBusy(false); setConfirming(false);
    if (err) return setError(err.message);
    if (!enabled) setUntil('');
    router.refresh();
  }

  return (
    <section className={`mb-10 rounded-lg border bg-white p-5 ${on ? 'border-alert' : 'border-line'}`}>
      <h2 className="text-lg font-bold">Maintenance mode</h2>
      <p className={`mb-4 text-sm font-semibold ${on ? 'text-alert' : 'text-leaf'}`}>
        {on ? 'The system is OFF for everyone except administrators.' : 'The system is ON for all users.'}
      </p>
      <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
        <div>
          <label className="label" htmlFor="m-message">Message to users (optional)</label>
          <input id="m-message" className="field" maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="m-until">Expected back (optional)</label>
          <input id="m-until" type="datetime-local" className="field" value={until} onChange={(e) => setUntil(e.target.value)} />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {on ? (
          <>
            <button className="btn btn-primary" disabled={busy} onClick={() => save(false)}>Turn system back on</button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => save(true)}>Update message</button>
          </>
        ) : confirming ? (
          <>
            <button className="btn btn-danger" disabled={busy} onClick={() => save(true)}>Yes, turn it off now</button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
          </>
        ) : (
          <button className="btn btn-danger" onClick={() => setConfirming(true)}>Turn system off for maintenance</button>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-alert">{error}</p>}
    </section>
  );
}
