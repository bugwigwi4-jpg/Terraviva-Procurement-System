'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function StaffAdmin({ id, staffCode, dateJoined }: { id: string; staffCode: string | null; dateJoined: string | null }) {
  const [code, setCode] = useState(staffCode ?? '');
  const [date, setDate] = useState(dateJoined ?? '');
  const [msg, setMsg] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().from('profiles').update({ staff_code: code.trim() || null, date_joined: date || null }).eq('id', id);
    setMsg(!error ? 'Saved.' : error.code === '23505' ? 'That staff code is already used.' : error.message);
  }

  return (
    <form onSubmit={save} className="-mt-2 flex flex-wrap items-end gap-3 px-5">
      <div><label className="label" htmlFor={`c-${id}`}>Staff code</label><input id={`c-${id}`} className="field" value={code} onChange={(e) => setCode(e.target.value)} /></div>
      <div><label className="label" htmlFor={`j-${id}`}>Date joined</label><input id={`j-${id}`} type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <button className="btn btn-ghost">Save staff details</button>
      {msg && <span role="status" className="text-sm">{msg}</span>}
    </form>
  );
}
