'use client';

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { FileText, Info, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

function PdfPage({ document, pageNumber, width, rotation }: { document: PDFDocumentProxy; pageNumber: number; width: number; rotation: number }) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [aspectRatio, setAspectRatio] = useState('0.707');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!container.current) return;
    const observer = new IntersectionObserver(entries => setVisible(entries[0].isIntersecting), { root: container.current.closest('.chart-viewport'), rootMargin: '500px' });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let render: { cancel: () => void; promise: Promise<unknown> } | undefined;
    async function draw() {
      const page = await document.getPage(pageNumber);
      const natural = page.getViewport({ scale: 1, rotation: (page.rotate + rotation) % 360 });
      if (cancelled) return;
      setAspectRatio(String(natural.width / natural.height));
      if (!visible || !canvas.current || width <= 0) return;
      const resolution = Math.min(window.devicePixelRatio || 1, 1.5, 2048 / width);
      const viewport = page.getViewport({ scale: width * resolution / natural.width, rotation: (page.rotate + rotation) % 360 });
      const context = canvas.current.getContext('2d');
      if (!context) throw new Error('Canvas is unavailable');
      canvas.current.width = Math.ceil(viewport.width);
      canvas.current.height = Math.ceil(viewport.height);
      setFailed(false);
      render = page.render({ canvas: canvas.current, canvasContext: context, viewport });
      await render.promise;
    }
    draw().catch(error => { if (!cancelled && error?.name !== 'RenderingCancelledException') setFailed(true); });
    return () => { cancelled = true; render?.cancel(); };
  }, [document, pageNumber, width, rotation, visible]);
  return <div ref={container} className="relative w-full border bg-paper" style={{ aspectRatio }}><canvas ref={canvas} className="block size-full" role="img" aria-label={`Official Naviair chart, page ${pageNumber} of ${document.numPages}`} />{failed && <div className="absolute inset-0 flex items-center justify-center gap-3 bg-sunken p-6 text-muted-foreground"><Info size={20} />This page could not be rendered. Open the original source.</div>}<span className="absolute right-2.5 bottom-2 rounded-sm border bg-card px-2 py-1 text-[0.71875rem] text-muted-foreground tabular-nums">{pageNumber} / {document.numPages}</span></div>;
}

export default function PdfDocument({ icao, name, rotation }: { icao: string; name: string; rotation: number }) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [width, setWidth] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let task: { destroy: () => Promise<void> } | undefined;
    setDocument(null);
    setError('');
    async function load() {
      const pdfjs = await import('pdfjs-dist');
      if (cancelled) return;
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
      const loading = pdfjs.getDocument({ url: `/api/charts/file?airport=${encodeURIComponent(icao)}&name=${encodeURIComponent(name)}`, withCredentials: true, enableXfa: false, standardFontDataUrl: '/pdfjs/standard_fonts/', cMapUrl: '/pdfjs/cmaps/', cMapPacked: true });
      task = loading;
      const loaded = await loading.promise;
      if (!cancelled) setDocument(loaded);
    }
    load().catch(() => { if (!cancelled) setError('This PDF could not be loaded. Your session may have expired or Naviair may be unavailable. Retry or open the original source.'); });
    return () => { cancelled = true; void task?.destroy(); };
  }, [icao, name, attempt]);
  return <div className="flex w-full flex-col gap-6" ref={container}>{error ? <div className="flex min-h-96 flex-col items-center justify-center gap-4 p-6 text-center text-muted-foreground" role="alert"><span className="flex size-14 items-center justify-center rounded-full border bg-card text-ink-2"><Info className="size-6" /></span><p className="max-w-md">{error}</p><Button variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}><RefreshCw data-icon="inline-start" />Retry document</Button><Button variant="link" size="sm" asChild><a href="/login">Check VATSIM sign-in</a></Button></div> : document ? Array.from({ length: document.numPages }, (_, index) => <PdfPage key={index + 1} document={document} pageNumber={index + 1} width={width} rotation={rotation} />) : <div className="flex min-h-96 flex-col items-center justify-center gap-4 p-6 text-center text-muted-foreground" role="status"><span className="flex size-14 items-center justify-center rounded-full border bg-card text-ink-2"><FileText className="size-6" /></span><p>Loading official Naviair chart…</p></div>}</div>;
}
