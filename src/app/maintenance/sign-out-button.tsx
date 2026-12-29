'use client';
import { createClient } from '@/lib/supabase/client';

export default function SignOutButton() {
  return (
    <button className="btn btn-ghost" onClick={async () => { await createClient().auth.signOut(); window.location.href = '/login'; }}>
      Sign out
    </button>
  );
}
