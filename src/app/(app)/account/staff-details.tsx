'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

type Props = { userId: string; avatarPath: string | null; staffCode: string | null; dateJoined: string | null; emergency: string | null };

export default function StaffDetails({ userId, avatarPath, staffCode, dateJoined, emergency }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [path, setPath] = useState(avatarPath);
  const [url, setUrl] = useState<string | null>(null);
  const [contact, setContact] = useState(emergency ?? '');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!path) return;
    supabase.storage.from('avatars').createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl ?? null));
  }, [path, supabase]);

  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setMsg('The picture is larger than 5 MB.');
    setBusy(true); setMsg('');
    const next = `${userId}/${Date.now()}.${file.type.split('/')[1]}`;
    const up = await supabase.storage.from('avatars').upload(next, file, { contentType: file.type });
    const saved = up.error ? up : await supabase.from('profiles').update({ avatar_path: next }).eq('id', userId);
    setBusy(false);
    if (saved.error) return setMsg(saved.error.message);
    setPath(next); setMsg('Picture saved.'); router.refresh();
  }

  async function saveContact(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('profiles').update({ emergency_contact: contact.trim() || null }).eq('id', userId);
    setMsg(error ? error.message : 'Saved.');
  }

  return (
    <section className="mb-6 rounded-lg border border-line bg-white p-5">
      <h2 className="mb-4 text-base font-bold">Staff details</h2>
      <div className="flex flex-wrap items-center gap-5">
        {url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={url} alt="Profile picture" className="h-24 w-24 rounded-full object-cover" />
          : <div className="flex h-24 w-24 items-center justify-center rounded-full border border-line text-sm text-mute">No photo</div>}
        <div>
          <label className="label" htmlFor="photo">Profile picture (JPG, PNG or WEBP, max 5 MB)</label>
          <input id="photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          <p className="mt-3 text-sm">Staff code: <b>{staffCode ?? 'Not set'}</b> · Date joined: <b>{dateJoined ?? 'Not set'}</b></p>
        </div>
      </div>
      <form onSubmit={saveContact} className="mt-4 max-w-md space-y-3">
        <label className="label" htmlFor="ec">Emergency contact (name and phone)</label>
        <input id="ec" className="field" value={contact} onChange={(e) => setContact(e.target.value)} />
        <button className="btn btn-primary">Save</button>
      </form>
      {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
    </section>
  );
}
