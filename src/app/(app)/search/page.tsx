import Link from 'next/link';
import PageHeader from '@/components/page-header';
import { createClient } from '@/lib/supabase/server';

const SOURCES = [
  { title: 'Requisitions', table: 'requisitions', columns: ['doc_number', 'title'], href: (id: string) => `/requisitions/${id}` },
  { title: 'Purchase orders', table: 'purchase_orders', columns: ['doc_number'], href: (id: string) => `/purchase-orders/${id}` },
  { title: 'Invoices', table: 'invoices', columns: ['doc_number'], href: (id: string) => `/invoices/${id}` },
  { title: 'Payments', table: 'payments', columns: ['doc_number'], href: (id: string) => `/payments/${id}` },
  { title: 'Suppliers', table: 'suppliers', columns: ['name', 'doc_number', 'tin'], href: () => '/suppliers' },
  { title: 'Contracts', table: 'contracts', columns: ['doc_number', 'title'], href: () => '/contracts' },
];

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  // Characters with a special meaning in filters are removed.
  const q = String((await searchParams).q ?? '').replace(/[,()%*\\"]/g, '').trim().slice(0, 60);
  const supabase = await createClient();
  // Row level security limits results to what this user may see.
  const results = q.length < 2 ? [] : await Promise.all(SOURCES.map(async (s) => {
    const { data } = await supabase.from(s.table).select(['id', ...s.columns].join(', '))
      .or(s.columns.map((c) => `${c}.ilike.%${q}%`).join(',')).limit(10);
    return { ...s, rows: (data ?? []) as unknown as Record<string, string>[] };
  }));
  const found = results.filter((r) => r.rows.length > 0);

  return (
    <>
      <PageHeader title="Search" subtitle="Find requisitions, orders, invoices, payments, suppliers and contracts." />
      <form action="/search" className="mb-8 flex max-w-xl gap-3">
        <input name="q" defaultValue={q} className="field" placeholder="Number, title, supplier or TIN" aria-label="Search" autoFocus />
        <button className="btn btn-primary">Search</button>
      </form>
      {q.length >= 2 && found.length === 0 && <p className="text-sm text-mute">Nothing found for “{q}”.</p>}
      {found.map((r) => (
        <section key={r.table} className="mb-6">
          <h2 className="mb-2 text-lg font-bold">{r.title}</h2>
          <ul className="divide-y divide-line rounded-lg border border-line bg-white text-sm">
            {r.rows.map((row) => (
              <li key={row.id}>
                <Link href={r.href(row.id)} className="block p-3 hover:underline">{r.columns.map((c) => row[c]).filter(Boolean).join(' · ')}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
