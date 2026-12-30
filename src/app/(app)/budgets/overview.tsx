import { formatMoney } from '@/lib/format';

type Row = Record<string, any>;

export default function BudgetOverview({ rows, budgets, grants }: { rows: Row[]; budgets: Row[]; grants: Row[] }) {
  if (rows.length === 0) return null;
  const grantOf = new Map(budgets.map((b) => [b.id, grants.find((g) => g.id === b.grant_id)?.code]));
  // Currencies are never added together.
  const groups = new Map<string, { label: string; currency: string; allocated: number; used: number }>();
  for (const b of rows) {
    const grant = grantOf.get(b.budget_id) ?? 'No grant';
    const key = `${b.fiscal_year}|${grant}|${b.currency}`;
    const g = groups.get(key) ?? { label: `${grant} · ${b.fiscal_year}`, currency: b.currency, allocated: 0, used: 0 };
    g.allocated += Number(b.allocated_amount);
    g.used += Number(b.allocated_amount) - Number(b.available_amount);
    groups.set(key, g);
  }

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-lg font-bold">Spending by grant</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {[...groups.entries()].map(([key, g]) => {
          const pct = g.allocated > 0 ? Math.round((g.used * 100) / g.allocated) : 0;
          const high = pct >= 80;
          return (
            <div key={key} className={`rounded-lg border bg-white p-4 ${high ? 'border-alert' : 'border-line'}`}>
              <p className="flex justify-between font-semibold">
                <span>{g.label} ({g.currency})</span>
                <span className={high ? 'text-alert' : 'text-leaf'}>{pct}%</span>
              </p>
              <div className="my-2 h-3 overflow-hidden rounded bg-gray-200">
                <div className={`h-full ${high ? 'bg-alert' : 'bg-teal'}`} style={{ width: `${Math.min(pct, 100)}%` }} />
              </div>
              <p className="text-xs text-mute">Used {formatMoney(g.used, g.currency)} of {formatMoney(g.allocated, g.currency)}</p>
              {high && <p className="mt-1 text-xs font-semibold text-alert">{pct > 100 ? 'Over budget' : 'Almost used up'}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
