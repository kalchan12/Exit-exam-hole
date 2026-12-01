'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { isAdmin } from '@/lib/rbac';
import MajorSelect, { type AdminMajor } from '@/components/admin/MajorSelect';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import { supabase, isSupabaseConfigured, withSupabaseTimeout } from '@/lib/supabaseClient';
import { formatDate, formatFileSize } from '@/lib/utils';
import { toSafeHref } from '@/lib/sanitizeUrl';
import { FileText, Upload, Trash2, Search, ExternalLink, AlertCircle, CheckCircle } from 'lucide-react';

interface DocumentRecord {
  id: string;
  title: string;
  topic: string;
  major: AdminMajor;
  file_url: string;
  storage_path?: string;
  file_name: string;
  file_size: number;
  created_at: string;
}

type Tab = 'upload' | 'list';

export default function AdminDocumentsPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, profileLoading } = useAuth();
  const [tab, setTab] = useState<Tab>('upload');

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [major, setMajor] = useState<AdminMajor>('Both');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(false);

  const loadDocuments = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setError('Supabase is unconfigured or offline.');
      return;
    }
    setLoadingDocs(true);
    try {
      const { data, error: fetchError } = await withSupabaseTimeout(
        supabase.from('documents').select('*').order('created_at', { ascending: false }),
        5000,
      );
      if (fetchError) {
        setError(`Failed to load documents: ${fetchError.message}`);
      } else {
        setDocuments((data || []) as DocumentRecord[]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents.');
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || profileLoading) return;
    if (!isAdmin(profile ?? user)) {
      router.replace('/dashboard');
      return;
    }
    loadDocuments();
  }, [user, profile, authLoading, profileLoading, router, loadDocuments]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      if (selected.type !== 'application/pdf') {
        setError('Only PDF files are allowed.');
        setFile(null);
        return;
      }
      if (selected.size > 50 * 1024 * 1024) {
        setError('File size must be less than 50MB.');
        setFile(null);
        return;
      }
      setError('');
      setFile(selected);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      setError('Supabase Storage is offline.');
      return;
    }
    if (!file || !title.trim() || !topic.trim()) {
      setError('Please fill in all fields and select a PDF file.');
      return;
    }

    setUploading(true);
    setUploadProgress(20);
    setError('');
    setSuccess('');

    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}.pdf`;
    const storagePath = `pdfs/${fileName}`;

    try {
      const { error: uploadError } = await withSupabaseTimeout(
        supabase.storage.from('documents').upload(storagePath, file, {
          contentType: 'application/pdf',
          cacheControl: '3600',
          upsert: false,
        }),
        15000,
      );

      if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

      setUploadProgress(65);
      const {
        data: { publicUrl },
      } = supabase.storage.from('documents').getPublicUrl(storagePath);

      const { error: insertError } = await withSupabaseTimeout(
        supabase.from('documents').insert({
          title: title.trim(),
          topic: topic.trim(),
          major,
          file_url: publicUrl,
          storage_path: storagePath,
          file_name: file.name,
          file_size: file.size,
          uploaded_by: user?.id ?? null,
        }),
        6000,
      );

      if (insertError) {
        // Roll back orphaned Storage file on DB failure
        await supabase.storage.from('documents').remove([storagePath]);
        throw new Error(`Failed to save metadata: ${insertError.message}`);
      }

      setUploadProgress(100);
      setSuccess(`"${title}" uploaded successfully!`);
      setTitle('');
      setTopic('');
      setMajor('Both');
      setFile(null);
      const fileInput = document.getElementById('pdf-file-input') as HTMLInputElement | null;
      if (fileInput) fileInput.value = '';

      await loadDocuments();
      setTimeout(() => {
        setSuccess('');
        setUploadProgress(0);
        setTab('list');
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc: DocumentRecord) => {
    if (!confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    setError('');

    try {
      let storagePath = doc.storage_path;
      if (!storagePath && doc.file_url) {
        try {
          const parsedUrl = new URL(doc.file_url);
          const marker = '/storage/v1/object/public/documents/';
          const idx = parsedUrl.pathname.indexOf(marker);
          if (idx !== -1) {
            storagePath = decodeURIComponent(parsedUrl.pathname.slice(idx + marker.length));
          }
        } catch {
          storagePath = undefined;
        }
      }

      if (storagePath) {
        const { error: storageErr } = await supabase.storage
          .from('documents')
          .remove([storagePath]);
        if (storageErr) {
          throw new Error(`Storage delete failed: ${storageErr.message}`);
        }
      }

      const { error: dbErr } = await supabase.from('documents').delete().eq('id', doc.id);
      if (dbErr) throw dbErr;

      setDocuments(prev => prev.filter(d => d.id !== doc.id));
      setSuccess('Document deleted successfully.');
      setTimeout(() => setSuccess(''), 2500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete document.');
    }
  };

  const filtered = documents.filter(doc => {
    if (!searchQuery) return true;
    const sq = searchQuery.toLowerCase();
    return (
      doc.title.toLowerCase().includes(sq) ||
      doc.topic.toLowerCase().includes(sq) ||
      (doc.file_name && doc.file_name.toLowerCase().includes(sq))
    );
  });

  if (authLoading || profileLoading) {
    return <PageSkeleton />;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-4">
      <AdminPageHeader
        title="Document"
        accent="Manager"
        subtitle="Upload and manage PDF study guides in Supabase Storage."
        tabs={[
          { id: 'upload', label: 'Upload PDF' },
          { id: 'list', label: `All Documents (${documents.length})` },
        ]}
        activeTab={tab}
        onTabChange={t => setTab(t as Tab)}
      />

      {error && (
        <div className="p-4 rounded-xl bg-error-container border border-error/30 text-on-error-container text-label-sm flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-secondary-container/40 border border-secondary/30 text-secondary text-label-sm flex items-center gap-2.5">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {tab === 'upload' ? (
        <form onSubmit={handleUpload} className="card p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="label-text" htmlFor="doc-title">
                Document Title *
              </label>
              <input
                id="doc-title"
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Operating Systems Midterm Guide"
                className="input-field"
              />
            </div>

            <div>
              <label className="label-text" htmlFor="doc-topic">
                Topic / Course *
              </label>
              <input
                id="doc-topic"
                type="text"
                required
                value={topic}
                onChange={e => setTopic(e.target.value)}
                placeholder="e.g. Operating Systems"
                className="input-field"
              />
            </div>

            <MajorSelect value={major} onChange={setMajor} />

            <div>
              <label className="label-text" htmlFor="pdf-file-input">
                PDF File (Max 50MB) *
              </label>
              <input
                id="pdf-file-input"
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                className="input-field py-2 text-label-sm file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-primary-container file:text-on-primary-container file:text-label-xs file:font-bold"
              />
            </div>
          </div>

          {uploadProgress > 0 && (
            <div className="space-y-1.5">
              <div className="progress-bar">
                <div className="progress-bar-fill" style={{ width: `${uploadProgress}%` }} />
              </div>
              <p className="text-label-xs text-on-surface-variant">
                Uploading... {uploadProgress}%
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Upload PDF'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="card p-4 relative">
            <Search className="absolute left-7 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search documents by title, topic, or filename..."
              className="input-field pl-10"
            />
          </div>

          {loadingDocs ? (
            <PageSkeleton />
          ) : filtered.length === 0 ? (
            <div className="card p-12 text-center text-on-surface-variant">
              No documents found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map(doc => (
                <div
                  key={doc.id}
                  className="card p-5 flex items-start justify-between gap-4 group"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary-container text-primary flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-body-base font-bold text-on-surface truncate">
                        {doc.title}
                      </h3>
                      <p className="text-label-xs text-on-surface-variant mt-0.5">
                        {doc.topic} · {doc.major}
                      </p>
                      <p className="text-label-xs text-on-surface-variant mt-1">
                        {formatFileSize(doc.file_size)} · {formatDate(doc.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={toSafeHref(doc.file_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${doc.title}`}
                      className="p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-primary transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      aria-label={`Delete ${doc.title}`}
                      className="p-2 rounded-lg bg-error-container/30 text-error hover:bg-error hover:text-on-error transition-colors opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
