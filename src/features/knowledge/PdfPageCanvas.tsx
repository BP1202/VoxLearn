import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { Loader2 } from 'lucide-react';

interface PdfPageCanvasProps {
  pdfBytes: ArrayBuffer;
  pageNumber: number;
}

export function PdfPageCanvas({ pdfBytes, pageNumber }: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [rendering, setRendering] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeRenderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;

    async function renderPage() {
      setRendering(true);
      setError(null);
      try {
        pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
        if (cancelled) return;

        const safePage = Math.min(Math.max(1, pageNumber), pdfDoc.numPages);
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;

        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const targetWidth = Math.max(280, container.clientWidth - 16);
        const cssScale = Math.min(1.8, targetWidth / baseViewport.width);
        const dpr = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: cssScale * dpr });

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        activeRenderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
        });
        await activeRenderTask.promise;
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to render PDF page.';
          if (!msg.toLowerCase().includes('cancel')) {
            setError(msg);
          }
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      try {
        activeRenderTask?.cancel();
      } catch {
        // Ignore cancel errors
      }
      try {
        pdfDoc?.cleanup();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [pdfBytes, pageNumber]);

  return (
    <div ref={containerRef} className="kd-pdf-canvas-wrap">
      {rendering && (
        <div className="kd-pdf-rendering">
          <Loader2 size={16} className="cs-spin" />
          <span>Rendering PDF page {pageNumber}...</span>
        </div>
      )}
      {error && <div className="kd-error">{error}</div>}
      <canvas ref={canvasRef} className="kd-pdf-canvas" />
    </div>
  );
}
