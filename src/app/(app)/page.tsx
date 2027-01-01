import Link from 'next/link';
import PageHeader from '@/components/page-header';
import StatusBadge from '@/components/status-badge';
import { createClient } from '@/lib/supabase/server';
import { APPROVER_ROLES, can, getContext, hasAny } from '@/lib/auth';
import { formatDate, formatMoney, label } from '@/lib/format';

const REQ_STATUSES = ['draft', 'in_approval', 'approved', 'converted', 'rejected', 'cancelled', 'closed'];
type Row = Record<string, any>;

const total = (rows: Row[], key: string) => {
  const sums = new Map<string, number>();
  rows.forEach((r) => sums.set(r.currency, (sums.get(r.currency) ?? 0) + Number(r[key] ?? 0)));
  return Array.from(sums).map(([c, v]) => formatMoney(v, c)).join(' + ') || formatMoney(0);
};
const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

export default async function Dashboard() {
  const ctx = (await getContext())!;
  const supabase = await createClient();
  const all = can(ctx.roles, 'readAll');
  const today = day(0);

  // Row level security limits every query to what this user may see.
  const [reqs, pos, invoices, payments, suppliers, rfqs, contracts, budgets, grns, approvals] = await Promise.all([
    supabase.from('requisitions').select('id, doc_number, title, status, total_estimated, currency, created_at').order('created_at', { ascending: false }).limit(1000),
    supabase.from('purchase_orders').select('id, doc_number, status, total_amount, currency, suppliers(name)').order('created_at', { ascending: false }).limit(1000),
    supabase.from('invoices').select('status, due_date, total_amount, currency').limit(1000),
    supabase.from('payments').select('status, amount, currency, paid_date').limit(1000),
    supabase.from('suppliers').select('status').limit(1000),
    supabase.from('rfqs').select('id, doc_number, title, closing_date').eq('status', 'published'),
    supabase.from('contracts').select('doc_number, title, end_date').eq('status', 'active').lte('end_date', day(60)),
    supabase.from('v_budget_utilization').select('name, allocated_amount, available_amount'),
    supabase.from('goods_received_notes').select('id, doc_number').eq('status', 'draft'),
    supabase.from('approvals').select('approver_role').eq('status', 'pending'),
  ]);
  const R: Row[] = reqs.data ?? [], P: Row[] = pos.data ?? [], I: Row[] = invoices.data ?? [], Y: Row[] = payments.data ?? [], S: Row[] = suppliers.data ?? [];

  const openPos = P.filter((p) => ['approved', 'sent', 'partially_received'].includes(p.status));
  const unpaid = I.filter((i) => !['paid', 'cancelled'].includes(i.status));
  const paidThisYear = Y.filter((y) => y.status === 'processed' && String(y.paid_date).startsWith(today.slice(0, 4)));
  const waiting = hasAny(ctx.roles, APPROVER_ROLES) ? (approvals.data ?? []).filter((a: Row) => ctx.roles.includes(a.approver_role)).length : 0;

  const alerts: { text: string; href: string }[] = [];
  if (waiting) alerts.push({ text: `${waiting} approval${waiting === 1 ? '' : 's'} waiting for your role`, href: '/approvals' });
  const overdue = unpaid.filter((i) => i.due_date && i.due_date < today);
  if (overdue.length) alerts.push({ text: `${overdue.length} overdue invoice(s): ${total(overdue, 'total_amount')}`, href: '/invoices' });
  const pendingPay = Y.filter((y) => y.status === 'pending').length;
  if (all && pendingPay) alerts.push({ text: `${pendingPay} payment(s) pending`, href: '/payments' });
  (rfqs.data ?? []).filter((r: Row) => r.closing_date && String(r.closing_date).slice(0, 10) <= day(7)).forEach((r: Row) =>
    alerts.push({ text: `${r.doc_number} ${r.title}: closing date ${formatDate(r.closing_date)}`, href: `/rfqs/${r.id}` }));
  (contracts.data ?? []).forEach((c: Row) => alerts.push({ text: `Contract ${c.doc_number} ${c.title} ends ${formatDate(c.end_date)}`, href: '/contracts' }));
  (budgets.data ?? []).forEach((b: Row) => {
    const alloc = Number(b.allocated_amount);
    const used = alloc ? Math.round(((alloc - Number(b.available_amount)) / alloc) * 100) : 0;
    if (used >= 80) alerts.push({ text: `Budget “${b.name}” is ${used}% used`, href: '/budgets' });
  });
  (grns.data ?? []).forEach((g: Row) => alerts.push({ text: `${g.doc_number} is waiting to be confirmed`, href: `/grns/${g.id}` }));

  const cards = [
    { title: 'Requisitions', value: R.length, note: `${R.filter((r) => r.status === 'in_approval').length} in approval`, href: '/requisitions' },
    ...(all ? [
      { title: 'Open purchase orders', value: openPos.length, note: total(openPos, 'total_amount'), href: '/purchase-orders' },
      { title: 'Unpaid invoices', value: unpaid.length, note: total(unpaid, 'total_amount'), href: '/invoices' },
      { title: 'Paid this year', value: paidThisYear.length, note: total(paidThisYear, 'amount'), href: '/payments' },
      { title: 'Approved suppliers', value: S.filter((s) => s.status === 'approved').length, note: `${S.filter((s) => s.status === 'pending').length} pending`, href: '/suppliers' },
      { title: 'Open RFQs', value: (rfqs.data ?? []).length, note: 'Published', href: '/rfqs' },
    ] : []),
  ];
  const actions = [
    { text: 'New requisition', href: '/requisitions/new', show: true },
    { text: 'Add supplier', href: '/suppliers/new', show: can(ctx.roles, 'procurement') },
    { text: 'Receive goods', href: '/grns/new', show: can(ctx.roles, 'store') },
    { text: 'Record invoice', href: '/invoices/new', show: can(ctx.roles, 'finance') || can(ctx.roles, 'procurement') },
    { text: 'Search', href: '/search', show: true },
  ].filter((a) => a.show);
  const panel = 'rounded-lg border border-line bg-white p-5';

  return (
    <>
      <PageHeader title={`Welcome, ${ctx.profile?.full_name?.split(' ')[0] ?? 'there'}`} subtitle="Procurement at a glance, and what needs your attention." />
      <div className="mb-6 flex flex-wrap gap-2">
        {actions.map((a, i) => <Link key={a.href} href={a.href} className={`btn ${i === 0 ? 'btn-primary' : 'btn-ghost'}`}>{a.text}</Link>)}
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.title} href={c.href} className={`${panel} hover:border-teal`}>
            <p className="text-sm text-mute">{c.title}</p>
            <p className="num mt-1 text-3xl font-bold">{c.value}</p>
            <p className="mt-1 text-xs text-mute">{c.note}</p>
          </Link>
        ))}
      </div>
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <section className={panel}>
          <h2 className="mb-3 text-lg font-bold">Needs attention</h2>
          {alerts.length === 0 ? <p className="text-sm text-mute">Nothing urgent right now.</p> : (
            <ul className="divide-y divide-line text-sm">
              {alerts.slice(0, 10).map((a, i) => <li key={i}><Link href={a.href} className="block py-2 hover:underline">{a.text}</Link></li>)}
            </ul>
          )}
        </section>
        <section className={panel}>
          <h2 className="mb-3 text-lg font-bold">Requisitions by status</h2>
          {REQ_STATUSES.map((s) => {
            const n = R.filter((r) => r.status === s).length;
            return (
              <Link key={s} href={`/requisitions?status=${s}`} className="mb-2 block text-sm">
                <span className="flex justify-between"><span>{label(s)}</span><b className="num">{n}</b></span>
                <span className="mt-1 block h-2 rounded bg-paper"><span className="block h-2 rounded bg-teal" style={{ width: `${R.length ? (n / R.length) * 100 : 0}%` }} /></span>
              </Link>
            );
          })}
        </section>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={panel}>
          <h2 className="mb-3 text-lg font-bold">Recent requisitions</h2>
          <ul className="divide-y divide-line text-sm">
            {R.slice(0, 6).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                <Link href={`/requisitions/${r.id}`} className="hover:underline"><b className="text-teal">{r.doc_number}</b> {r.title}<br /><span className="text-xs text-mute">{formatMoney(r.total_estimated, r.currency)} · {formatDate(r.created_at)}</span></Link>
                <StatusBadge status={r.status} />
              </li>
            ))}
            {R.length === 0 && <li className="py-2 text-mute">No requisitions yet.</li>}
          </ul>
        </section>
        {all && (
          <section className={panel}>
            <h2 className="mb-3 text-lg font-bold">Recent purchase orders</h2>
            <ul className="divide-y divide-line text-sm">
              {P.slice(0, 6).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/purchase-orders/${p.id}`} className="hover:underline"><b className="text-teal">{p.doc_number}</b> {p.suppliers?.name}<br /><span className="text-xs text-mute">{formatMoney(p.total_amount, p.currency)}</span></Link>
                  <StatusBadge status={p.status} />
                </li>
              ))}
              {P.length === 0 && <li className="py-2 text-mute">No purchase orders yet.</li>}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
