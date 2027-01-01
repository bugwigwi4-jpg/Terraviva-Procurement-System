'use client';
import { useEffect, useRef, useState } from 'react';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';
const TILES: Record<string, string> = {
  doc: '#2b579a', docx: '#2b579a', xls: '#217346', xlsx: '#217346', csv: '#217346', ppt: '#c43e1c', pptx: '#c43e1c',
};

function loadPdfJs() {
  const w = window as any;
  w.pdfjsLoading ??= new Promise<any>((resolve, reject) => {
    if (w.pdfjsLib) return resolve(w.pdfjsLib);
    const s = document.createElement('script');
    s.src = `${PDFJS}/pdf.min.js`;
    s.onload = () => resolve(w.pdfjsLib);
    s.onerror = () => { w.pdfjsLoading = undefined; reject(new Error('PDF preview unavailable')); };
    document.head.appendChild(s);
  });
  return w.pdfjsLoading.then((lib: any) => { lib.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.js`; return lib; });
}

export default function FileThumb({ name, url, thumb, mime }: { name: string; url: string | null; thumb: string | null; mime: string }) {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const isPdf = mime === 'application/pdf' || ext === 'pdf';
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (!isPdf || !url) return;
    let stop = false;
    (async () => {
      try {
        const lib = await loadPdfJs();
        const page = await (await lib.getDocument({ url, isEvalSupported: false }).promise).getPage(1);
        const viewport = page.getViewport({ scale: 420 / page.getViewport({ scale: 1 }).width });
        const el = canvas.current;
        if (!el || stop) return;
        el.width = viewport.width; el.height = viewport.height;
        await page.render({ canvasContext: el.getContext('2d')!, viewport }).promise;
        if (!stop) setDrawn(true);
      } catch { /* the coloured tile stays */ }
    })();
    return () => { stop = true; };
  }, [isPdf, url]);

  if (url && mime.startsWith('image/') && ext !== 'heic') {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={thumb ?? url} alt={name} loading="lazy" className="h-full w-full object-cover" />;
  }
  if (url && mime.startsWith('video/')) {
    return (
      <span className="relative block h-full w-full bg-black">
        <video src={`${url}#t=0.5`} preload="metadata" muted playsInline className="pointer-events-none h-full w-full object-cover" />
        <span className="absolute inset-0 flex items-center justify-center text-4xl text-white drop-shadow">▶</span>
      </span>
    );
  }
  const color = isPdf ? '#b30b00' : mime.startsWith('audio/') ? '#6b4fa0' : TILES[ext] ?? '#47606b';
  return (
    <span className="relative block h-full w-full">
      {isPdf && <canvas ref={canvas} className={`w-full ${drawn ? '' : 'hidden'}`} />}
      {!drawn && (
        <span className="flex h-full w-full flex-col items-center justify-center text-white" style={{ background: color }}>
          <span className="text-2xl font-bold">{mime.startsWith('audio/') ? '♪' : ext.toUpperCase().slice(0, 4) || 'FILE'}</span>
          <span className="mt-1 max-w-[90%] truncate text-xs">{name}</span>
        </span>
      )}
    </span>
  );
}
