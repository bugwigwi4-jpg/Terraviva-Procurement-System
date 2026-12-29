import { redirect } from 'next/navigation';
import SignOutButton from './sign-out-button';
import { createClient } from '@/lib/supabase/server';
import { formatUntil, type Maintenance } from '@/lib/maintenance';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Maintenance' };

export default async function MaintenancePage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_maintenance');
  const m = data as Maintenance | null;
  if (!m?.enabled) redirect('/');
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <meta httpEquiv="refresh" content="60" />
      <div className="max-w-md rounded-lg border border-line bg-white p-8 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/terraviva-logo.svg" alt="Terraviva" width={96} height={96} className="mx-auto mb-4" />
        <h1 className="text-xl font-bold">The system is under maintenance</h1>
        <p className="mt-2 text-sm text-mute">{m.message || 'We are making improvements. Please try again shortly.'}</p>
        {m.until && <p className="mt-3 text-sm font-semibold">Expected back: {formatUntil(m.until)} (EAT)</p>}
        <p className="mt-3 text-xs text-mute">This page checks again every minute.</p>
        <div className="mt-6">
          {user ? <SignOutButton /> : <a href="/login" className="text-xs text-mute underline">Administrator sign in</a>}
        </div>
      </div>
    </main>
  );
}
