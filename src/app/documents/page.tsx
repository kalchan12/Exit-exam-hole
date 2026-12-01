'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { getDocuments, type StudyDocument } from '@/lib/dataLoader';
import { formatDate, formatFileSize } from '@/lib/utils';
import { toSafeHref } from '@/lib/sanitizeUrl';
import {
  Search,
  FileText,
  ChevronLeft,
  ChevronRight,
  X,
  Download,
  WifiOff,
  RefreshCw,
} from 'lucide-react';

const PdfViewer = dynamic(() => import('@/components/documents/PdfViewer'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center p-12 text-on-surface-variant">
      Initializing PDF viewer...
    </div>
  ),
});

type DocumentRecord = StudyDocument & { file_name?: string };

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [selectedMajor, setSelectedMajor] = useState('all');
  const [viewingDoc, setViewingDoc] = useState<DocumentRecord | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    const res = await getDocuments();
    setDocuments(res.documents as DocumentRecord[]);
    setOffline(res.offline);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    if (!viewingDoc) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewingDoc(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [viewingDoc]);

  const topics = useMemo(() => {
    const topicSet = new Set(documents.map(d => d.topic));
    return Array.from(topicSet).sort();
  }, [documents]);

  const filtered = useMemo(() => {
    return documents.filter(doc => {
      if (selectedTopic !== 'all' && doc.topic !== selectedTopic) return false;
      if (selectedMajor !== 'all' && doc.major !== selectedMajor && doc.major !== 'Both') return false;
      if (searchQuery) {
        const sq = searchQuery.toLowerCase();
        return (
          doc.title.toLowerCase().includes(sq) ||
          doc.topic.toLowerCase().includes(sq) ||
          (doc.file_name && doc.file_name.toLowerCase().includes(sq))
        );
      }
      return true;
    });
  }, [documents, selectedTopic, selectedMajor, searchQuery]);

  if (viewingDoc) {
    const safeDownloadUrl = toSafeHref(viewingDoc.file_url);
    return (
      <div
        className="fixed inset-0 z-[100] bg-surface flex flex-col animate-in fade-in"
        role="dialog"
        aria-modal="true"
        aria-label={viewingDoc.title}
      >
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-surface border-b border-outline-variant shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setViewingDoc(null)}
              className="flex items-center gap-2 text-on-surface-variant hover:text-on-surface transition-colors p-2 rounded-lg hover:bg-surface-container-low shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="text-label-xs font-bold tracking-wider hidden sm:inline">Back</span>
            </button>
            <div className="w-px h-6 bg-outline-variant hidden sm:block" />
            <div className="min-w-0">
              <h2 className="text-label-sm font-bold text-on-surface truncate">{viewingDoc.title}</h2>
              <p className="text-label-xs text-on-surface-variant font-bold tracking-wider truncate">
                {viewingDoc.topic}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {safeDownloadUrl !== '#' && (
              <a
                href={safeDownloadUrl}
                download={viewingDoc.file_name || `${viewingDoc.title}.pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-primary-container text-on-primary-container hover:brightness-110 transition-all text-label-xs font-bold tracking-wider"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Download</span>
              </a>
            )}
            <button
              onClick={() => setViewingDoc(null)}
              aria-label="Close document viewer"
              className="p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <PdfViewer fileUrl={viewingDoc.file_url} title={viewingDoc.title} />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-headline-2xl font-bold text-on-surface">PDF Documents</h1>
          <p className="text-body-base text-on-surface-variant mt-1">
            {filtered.length} document{filtered.length !== 1 ? 's' : ''} available
          </p>
        </div>
        {offline && (
          <button
            onClick={loadDocuments}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-tertiary-fixed-dim/20 border border-tertiary/30 text-label-xs font-bold text-on-surface"
          >
            <WifiOff className="w-3.5 h-3.5 text-tertiary" />
            Cloud Storage Paused · Retry
            <RefreshCw className="w-3.5 h-3.5 text-primary" />
          </button>
        )}
      </div>

      <div className="card p-4 flex flex-col sm:flex-row flex-wrap gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            aria-label="Search documents"
            className="input-field pl-10"
            placeholder="Search documents..."
          />
        </div>
        <select
          value={selectedTopic}
          onChange={e => setSelectedTopic(e.target.value)}
          aria-label="Filter documents by topic"
          className="input-field w-full sm:w-fit min-w-[140px]"
        >
          <option value="all">All Topics</option>
          {topics.map(t => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={selectedMajor}
          onChange={e => setSelectedMajor(e.target.value)}
          aria-label="Filter documents by major"
          className="input-field w-full sm:w-fit min-w-[130px]"
        >
          <option value="all">All Majors</option>
          <option value="CSE">CSE</option>
          <option value="Software">Software</option>
          <option value="Both">Both</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="card p-5 h-44 bg-surface-container-high" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <div className="text-4xl mb-2">📄</div>
          <h3 className="text-headline-xl-mobile font-semibold text-on-surface">
            {offline ? 'Cloud Documents Unavailable Offline' : 'No Documents Found'}
          </h3>
          <p className="text-on-surface-variant max-w-md mx-auto">
            {offline
              ? 'PDF documents are hosted in Supabase Storage, which is currently paused or offline. You can still study Notes, Learning Bytes, and Practice Questions locally.'
              : 'Try adjusting your search or filter settings.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(doc => (
            <button
              key={doc.id}
              onClick={() => setViewingDoc(doc)}
              className="card p-5 text-left hover:border-primary-fixed-dim transition-all group flex flex-col justify-between min-h-[160px]"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-container text-primary flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-body-base font-bold text-on-surface group-hover:text-primary transition-colors line-clamp-2">
                    {doc.title}
                  </h3>
                  <p className="text-label-xs text-on-surface-variant mt-1">{doc.topic}</p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-outline-variant flex items-center justify-between text-label-xs text-on-surface-variant">
                <span>
                  {formatFileSize(doc.file_size)} · {formatDate(doc.created_at)}
                </span>
                <span className="text-primary font-bold inline-flex items-center gap-0.5 group-hover:translate-x-1 transition-transform">
                  Open <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
