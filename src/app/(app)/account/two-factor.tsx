'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function TwoFactor() {
  const [factorId, setFactorId] = useState<string | null>(null); // active factor
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(true);
  const mfa = createClient().auth.mfa;

  async function load() {
    const { data, error } = await mfa.listFactors();
    if (error) setMsg(error.message);
    setFactorId(data?.totp[0]?.id ?? null);
    setBusy(false);
  }
  useEffect(() => { load(); }, []);

  async function start() {
    setBusy(true); setMsg('');
    const { data: list } = await mfa.listFactors();
    for (const f of list?.all ?? []) if (f.status === 'unverified') await mfa.unenroll({ factorId: f.id });
    const { data, error } = await mfa.enroll({ factorType: 'totp' });
    setBusy(false);
    if (error) return setMsg(error.message);
    setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg('');
    const { error } = await mfa.challengeAndVerify({ factorId: setup!.id, code: code.trim() });
    if (error) { setBusy(false); return setMsg(error.message); }
    setSetup(null); setCode('');
    await load();
  }

  async function turnOff() {
    if (!factorId) return;
    setBusy(true); setMsg('');
    const { error } = await mfa.unenroll({ factorId });
    if (error) { setBusy(false); return setMsg(error.message); }
    await createClient().auth.refreshSession();
    await load();
  }

  return (
    <section className="mt-8 rounded-lg border border-line bg-white p-5">
      <h2 className="text-lg font-bold">Two-step verification (optional)</h2>
      <p className="mb-4 text-sm text-mute">
        {factorId ? 'On. You enter a code from your authenticator app when you sign in.' : 'Add a code from Google or Microsoft Authenticator to protect your account.'}
      </p>
      {setup ? (
        <form onSubmit={confirm} className="max-w-xs space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} />
          <p className="break-all text-xs text-mute">Cannot scan? Enter this key: {setup.secret}</p>
          <label className="label" htmlFor="totp">6-digit code</label>
          <input id="totp" className="field" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn btn-primary" disabled={busy}>Turn on</button>
        </form>
      ) : factorId ? (
        <button className="btn btn-ghost" disabled={busy} onClick={turnOff}>Turn off two-step verification</button>
      ) : (
        <button className="btn btn-primary" disabled={busy} onClick={start}>Set up two-step verification</button>
      )}
      {msg && <p role="alert" className="mt-3 text-sm text-alert">{msg}</p>}
    </section>
  );
}
