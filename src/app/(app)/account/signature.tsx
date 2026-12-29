'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

// Removes the paper background, darkens the ink and trims empty space.
async function clean(file: File) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 600 / img.width, 600 / img.height);
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0, c.width, c.height);
  const data = g.getImageData(0, 0, c.width, c.height);
  const p = data.data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let i = 0; i < p.length; i += 4) {
    const light = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
    const ink = p[i + 3] > 0 && light < 150;
    p[i] = 10; p[i + 1] = 25; p[i + 2] = 70; p[i + 3] = ink ? 255 : 0;
    if (ink) {
      const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) throw new Error('No signature found. Sign with dark ink on white paper.');
  g.putImageData(data, 0, 0);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d')!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

export default function Signature({ userId }: { userId: string }) {
  const [saved, setSaved] = useState('');
  const [preview, setPreview] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    createClient().from('user_signatures').select('image').eq('user_id', userId).maybeSingle()
      .then(({ data }) => setSaved(data?.image ?? ''));
  }, [userId]);

  async function pick(file?: File) {
    if (!file) return;
    setMsg('');
    try { setPreview(await clean(file)); } catch (e) { setPreview(''); setMsg((e as Error).message); }
  }

  async function save() {
    const { error } = await createClient().from('user_signatures').upsert({ user_id: userId, image: preview, updated_at: new Date().toISOString() });
    if (error) return setMsg(error.message);
    setSaved(preview); setPreview(''); setMsg('Signature saved.');
  }

  return (
    <section className="mt-8 rounded-lg border border-line bg-white p-5">
      <h2 className="text-lg font-bold">My signature</h2>
      <p className="mb-3 text-sm text-mute">Added to purchase orders you approve. Upload a photo of your signature in dark ink on white paper.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {(preview || saved) && <img src={preview || saved} alt="Your signature" className="mb-3 h-20 max-w-full object-contain" />}
      <input type="file" accept="image/png,image/jpeg" className="field max-w-sm" onChange={(e) => pick(e.target.files?.[0])} />
      {preview && <button className="btn btn-primary mt-3" onClick={save}>Save signature</button>}
      {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
    </section>
  );
}
