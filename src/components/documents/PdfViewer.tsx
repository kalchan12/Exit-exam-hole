'use client';

import { useState, useEffect, useRef } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, ExternalLink } from 'lucide-react';
import { toSafeHref } from '@/lib/sanitizeUrl';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface PdfViewerProps {
  fileUrl: string;
  title: string;
}

export default function PdfViewer({ fileUrl, title }: PdfViewerProps) {
  const safeUrl = toSafeHref(fileUrl);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [loadError, setLoadError] = useState<boolean>(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => setContainerWidth(el.clientWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (safeUrl === '#') {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <p className="text-error font-medium">Invalid document URL.</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
        <p className="text-body-base text-on-surface-variant max-w-md">
          Unable to render this PDF inside the inline reader (it may be blocked by cross-origin headers or offline).
        </p>
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary inline-flex items-center gap-2"
        >
          <ExternalLink className="w-4 h-4" />
          Open PDF in New Tab
        </a>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-surface-dim">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 bg-surface-container border-b border-outline-variant">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPageNumber(p => Math.max(1, p - 1))}
            disabled={pageNumber <= 1}
            aria-label="Previous page"
            className="p-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface disabled:opacity-40 hover:bg-surface-container-high"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-label-xs font-bold text-on-surface px-2 tabular-nums">
            Page {pageNumber} of {numPages || '…'}
          </span>
          <button
            onClick={() => setPageNumber(p => Math.min(numPages || p, p + 1))}
            disabled={numPages === 0 || pageNumber >= numPages}
            aria-label="Next page"
            className="p-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface disabled:opacity-40 hover:bg-surface-container-high"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="w-px h-5 bg-outline-variant" />

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setScale(s => Math.max(0.6, +(s - 0.15).toFixed(2)))}
            aria-label="Zoom out"
            className="p-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container-high"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-label-xs font-bold text-on-surface w-12 text-center tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => setScale(s => Math.min(2.2, +(s + 0.15).toFixed(2)))}
            aria-label="Zoom in"
            className="p-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container-high"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Page Canvas */}
      <div ref={containerRef} className="flex-1 overflow-auto flex justify-center p-4 sm:p-6">
        <Document
          file={safeUrl}
          onLoadSuccess={({ numPages: total }) => {
            setNumPages(total);
            setPageNumber(1);
          }}
          onLoadError={() => setLoadError(true)}
          loading={
            <div className="p-12 text-on-surface-variant text-label-sm">
              Loading {title}...
            </div>
          }
        >
          <Page
            pageNumber={pageNumber}
            width={
              containerWidth
                ? Math.max(240, Math.min(820, containerWidth - 32)) * scale
                : undefined
            }
            scale={containerWidth ? 1 : scale}
            className="shadow-ambient-lg rounded-lg overflow-hidden"
          />
        </Document>
      </div>
    </div>
  );
}
