'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/page-header';
import { createClient } from '@/lib/supabase/client';
import { FILE_ACCEPT, categoryForFile, uploadAttachment } from '@/lib/attachments-client';
import { formatMoney } from '@/lib/format';

const empty = { description: '', quantity: '1', price: '' };

export default function OnlinePurchasePage() {
  const router = useRouter();
  const db = useMemo(() => createClient(), []);
  const [shop, setShop] = useState('Kikuu');
  const [order, setOrder] = useState('');
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [bought, setBought] = useState(false);
  const [lines, setLines] = useState([{ ...empty }]);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [savedId, setSavedId] = useState('');
  const [busy, setBusy] = useState(false);

  const total = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.price) || 0), 0);
  const update = (i: number, key: keyof typeof empty, value: string) =>
    setLines((ls) => ls.map((l, n) => (n === i ? { ...l, [key]: value } : l)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (bought && files.length === 0) return setError('Attach the receipt or a screenshot of the order.');
    setBusy(true);
    const note = `${bought ? 'Already bought' : 'To be bought'} online from ${shop}${order ? `, order ${order}` : ''}${date ? `, date ${date}` : ''}. ${reason}`.trim();
    const { data: req, error: e1 } = await db.from('requisitions')
      .insert({ title: `Online purchase: ${shop}${order ? ` (${order})` : ''}`, currency: 'TZS', justification: note })
      .select('id').single();
    if (e1 || !req) { setBusy(false); return setError(e1?.message ?? 'Could not save.'); }

    const fail = (text: string) => { setSavedId(req.id); setBusy(false); setError(`Saved as a draft, but ${text}`); };
    const { error: e2 } = await db.from('requisition_items').insert(lines.map((l, i) => ({
      requisition_id: req.id, description: l.description.trim(), quantity: Number(l.quantity), unit: 'pcs',
      estimated_unit_price: Number(l.price), sort_order: i,
    })));
    if (e2) return fail(`the items failed: ${e2.message}`);
    for (const file of files) {
      const res = await uploadAttachment(db, { entityType: 'requisition', entityId: req.id, file, category: categoryForFile(file, 'specification') });
      if (!res.ok) return fail(`${file.name} did not upload: ${res.error}`);
    }
    const { error: e3 } = await db.rpc('submit_requisition', { p_id: req.id });
    if (e3) return fail(`it was not submitted: ${e3.message}`);
    router.push(`/requisitions/${req.id}`);
  }

  return (
    <>
      <PageHeader title="Online purchase" subtitle="For goods from online shops. It goes for approval like any requisition." />
      <form onSubmit={submit} className="space-y-6">
        <section className="grid gap-4 rounded-lg border border-line bg-white p-5 md:grid-cols-3">
          <label className="label">Online shop<input required className="field" value={shop} onChange={(e) => setShop(e.target.value)} /></label>
          <label className="label">Order number<input required={bought} className="field" value={order} onChange={(e) => setOrder(e.target.value)} /></label>
          <label className="label">Order date<input type="date" required={bought} className="field" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="label md:col-span-3">Why is it needed?<textarea required rows={2} className="field" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <label className="flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" checked={bought} onChange={(e) => setBought(e.target.checked)} /> These goods have already been bought</label>
        </section>
        <section className="space-y-3 rounded-lg border border-line bg-white p-5">
          <h2 className="text-base font-bold">Items</h2>
          {lines.map((l, i) => (
            <div key={i} className="flex flex-wrap items-end gap-3">
              <label className="label grow">Item<input required className="field" value={l.description} onChange={(e) => update(i, 'description', e.target.value)} /></label>
              <label className="label">Quantity<input required type="number" min="0.01" step="any" className="field" value={l.quantity} onChange={(e) => update(i, 'quantity', e.target.value)} /></label>
              <label className="label">Unit price (TZS)<input required type="number" min="0" step="any" className="field" value={l.price} onChange={(e) => update(i, 'price', e.target.value)} /></label>
              {lines.length > 1 && <button type="button" className="btn btn-ghost" onClick={() => setLines((ls) => ls.filter((_, n) => n !== i))}>Remove</button>}
            </div>
          ))}
          <button type="button" className="btn btn-ghost" onClick={() => setLines((ls) => [...ls, { ...empty }])}>Add item</button>
          <p className="text-right font-bold">Total: {formatMoney(total)}</p>
          <label className="label">Receipt or order screenshot<input type="file" multiple accept={FILE_ACCEPT} className="field" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} /></label>
        </section>
        {error && <p role="alert" className="text-sm text-alert">{error} {savedId && <Link href={`/requisitions/${savedId}`} className="underline">Open the requisition</Link>}</p>}
        <button className="btn btn-primary" disabled={busy || !!savedId}>{busy ? 'Sending…' : 'Send for approval'}</button>
      </form>
    </>
  );
}
