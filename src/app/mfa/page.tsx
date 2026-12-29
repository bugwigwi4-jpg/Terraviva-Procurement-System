'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import SignOutButton from '@/app/maintenance/sign-out-button';

export default function MfaPage() {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg('');
    const mfa = createClient().auth.mfa;
    const { data, error: listError } = await mfa.listFactors();
    const factor = data?.totp[0];
    if (!factor) { setBusy(false); return setMsg(listError?.message ?? 'No authenticator found. Sign in again.'); }
    const { error } = await mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
    if (error) { setBusy(false); return setMsg(error.message); }
    const next = new URLSearchParams(window.location.search).get('next') ?? '/';
    const url = new URL(next, window.location.origin);
    window.location.href = url.origin === window.location.origin ? url.href : '/';
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-lg border border-line bg-white p-8">
        <h1 className="text-xl font-bold">Enter your verification code</h1>
        <p className="mb-4 mt-1 text-sm text-mute">Open your authenticator app and type the 6-digit code.</p>
        <form onSubmit={verify} className="space-y-3">
          <input aria-label="6-digit code" className="field" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Checking...' : 'Verify'}</button>
        </form>
        {msg && <p role="alert" className="mt-3 text-sm text-alert">{msg}</p>}
        <div className="mt-4"><SignOutButton /></div>
      </div>
    </main>
  );
}
