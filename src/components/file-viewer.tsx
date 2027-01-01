'use client';
import { useEffect, useRef, useState } from 'react';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';
const OFFICE = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'];

function loadPdfJs() {
  return new Promise<any>((resolve, reject) => {
    const w = window as any;
    if (w.pdfjsLib) return resolve(w.pdfjsLib);
    const s = document.createElement('script');
    s.src = `${PDFJS}/pdf.min.js`;
    s.onload = () => { w.pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.js`; resolve(w.pdfjsLib); };
    s.onerror = () => reject(new Error('Could not load the PDF viewer.'));
    document.head.appendChild(s);
  });
}

function PdfView({ url }: { url: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [msg, setMsg] = useState('Loading…');

  useEffect(() => {
    let stop = false;
    (async () => {
      try {
        const lib = await loadPdfJs();
        const pdf = await lib.getDocument({ url, isEvalSupported: false }).promise;
        const el = box.current;
        if (!el || stop) return;
        el.innerHTML = '';
        const width = Math.min(el.clientWidth || 800, 900);
        for (let n = 1; n <= Math.min(pdf.numPages, 50) && !stop; n++) {
          const page = await pdf.getPage(n);
          const scale = (width / page.getViewport({ scale: 1 }).width) * Math.min(window.devicePixelRatio || 1, 2);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width; canvas.height = viewport.height;
          canvas.style.cssText = `width:${width}px;max-width:100%;display:block;margin:0 auto 12px;background:#fff`;
          el.appendChild(canvas);
          await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
        }
        if (!stop) setMsg(pdf.numPages > 50 ? 'Showing the first 50 pages. Download to see the rest.' : '');
      } catch {
        if (!stop) setMsg('This PDF could not be shown here. Use Download.');
      }
    })();
    return () => { stop = true; };
  }, [url]);

  return <div className="w-full"><p className="mb-2 text-center text-sm text-white">{msg}</p><div ref={box} /></div>;
}

function TextView({ url }: { url: string }) {
  const [text, setText] = useState('Loading…');
  useEffect(() => {
    fetch(url).then((r) => (r.ok ? r.text() : Promise.reject())).then((t) => setText(t.slice(0, 200000))).catch(() => setText('Could not open this file. Use Download.'));
  }, [url]);
  return <pre className="w-full max-w-4xl self-start whitespace-pre-wrap rounded bg-white p-4 text-xs text-black">{text}</pre>;
}

export default function FileViewer({ name, url, mime, onClose }: { name: string; url: string; mime: string; onClose: () => void }) {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const [allowOffice, setAllowOffice] = useState(false);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  let body;
  if (mime.startsWith('image/') && ext !== 'heic') {
    // eslint-disable-next-line @next/next/no-img-element
    body = <img src={url} alt={name} className="max-h-full max-w-full object-contain" />;
  } else if (mime.startsWith('video/')) body = <video src={url} controls autoPlay playsInline className="max-h-full max-w-full" />;
  else if (mime.startsWith('audio/')) body = <audio src={url} controls autoPlay className="w-full max-w-md" />;
  else if (mime === 'application/pdf' || ext === 'pdf') body = <PdfView url={url} />;
  else if (ext === 'txt' || ext === 'csv') body = <TextView url={url} />;
  else if (OFFICE.includes(ext)) {
    body = allowOffice
      ? <iframe title={name} src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`} className="h-full w-full bg-white" />
      : (
        <div className="max-w-sm rounded-lg bg-white p-5 text-center text-sm">
          <p className="mb-3">Word, Excel and PowerPoint files are shown with Microsoft’s online viewer, so this file will be sent to Microsoft to display it.</p>
          <button type="button" className="btn btn-primary" onClick={() => setAllowOffice(true)}>Show file</button>
        </div>
      );
  } else body = <p className="text-sm text-white">This type of file cannot be previewed. Use Download.</p>;

  return (
    <div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-50 flex flex-col bg-black/90">
      <div className="flex items-center justify-between gap-3 bg-white px-4 py-2 text-sm">
        <p className="truncate font-semibold">{name}</p>
        <div className="flex shrink-0 gap-2">
          <a href={url} download={name} className="btn btn-ghost">Download</a>
          <button type="button" className="btn btn-primary" onClick={onClose}>Close</button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-3">{body}</div>
    </div>
  );
}
