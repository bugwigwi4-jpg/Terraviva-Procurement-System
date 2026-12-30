import PrintButton from '@/components/print-button';

const printStyles = `@page { size: A4; margin: 12mm; }
@media print {
  aside, .no-print, main .btn, main [role="status"] { display: none !important; }
  div:has(> aside) { display: block !important; }
  main { max-width: none !important; padding: 0 !important; }
  .overflow-x-auto { overflow: visible !important; }
  tr, dl { break-inside: avoid; }
  h2 { break-after: avoid; }
}`;

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  const today = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Africa/Dar_es_Salaam' }).format(new Date());
  return (
    <>
      <style>{printStyles}</style>
      <div className="no-print mb-4 flex justify-end"><PrintButton /></div>
      <header className="mb-6 hidden items-center gap-4 border-b-2 border-teal pb-3 print:flex">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/terraviva-logo.svg" alt="Terraviva" width={70} height={70} />
        <div>
          <p className="text-xl font-bold text-teal">Terraviva Procurement Report</p>
          <p className="text-sm">Prepared on {today}</p>
        </div>
      </header>
      {children}
    </>
  );
}
