'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { isAdmin } from '@/lib/rbac';
import { invalidateQuestionsCache } from '@/lib/dataLoader';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import { AlertCircle, CheckCircle, FolderSearch, Upload } from 'lucide-react';

interface ScanFile {
  department: string;
  year: string;
  fileName: string;
  questionCount: number;
}

interface ScanData {
  departments: string[];
  totalDepartments: number;
  totalFiles: number;
  totalQuestions: number;
  files: ScanFile[];
}

interface ProgressEntry {
  file: string;
  department: string;
  imported: number;
  skipped: number;
  failed: number;
  total: number;
  status: 'pending' | 'importing' | 'done' | 'error';
  error?: string;
}

export default function BulkImportPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, profileLoading } = useAuth();
  const [scanData, setScanData] = useState<ScanData | null>(null);
  const [selectedDepts, setSelectedDepts] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<ProgressEntry[]>([]);

  useEffect(() => {
    if (!authLoading && !profileLoading && !isAdmin(profile ?? user)) {
      router.replace('/dashboard');
    }
  }, [user, profile, authLoading, profileLoading, router]);

  const handleScan = async () => {
    setIsScanning(true);
    setError('');
    setProgress([]);
    try {
      const res = await fetch('/api/import-exams');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Scan failed');
      }
      setScanData(data);
      setSelectedDepts(new Set(data.departments));
      setSelectAll(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsScanning(false);
    }
  };

  const toggleDept = (dept: string) => {
    if (!scanData) return;
    const next = new Set(selectedDepts);
    if (next.has(dept)) next.delete(dept);
    else next.add(dept);
    setSelectedDepts(next);
    setSelectAll(next.size === scanData.departments.length);
  };

  const toggleSelectAll = () => {
    if (selectAll || !scanData) {
      setSelectedDepts(new Set());
      setSelectAll(false);
    } else {
      setSelectedDepts(new Set(scanData.departments));
      setSelectAll(true);
    }
  };

  const handleImport = async () => {
    if (!scanData) return;
    setIsImporting(true);
    setError('');

    const filesToImport = scanData.files.filter(f => selectedDepts.has(f.department));

    setProgress(
      filesToImport.map(f => ({
        file: `${f.department}/${f.year}/${f.fileName}`,
        department: f.department,
        imported: 0,
        skipped: 0,
        failed: 0,
        total: f.questionCount,
        status: 'importing' as const,
      })),
    );

    try {
      const CHUNK_SIZE = 10;
      for (let i = 0; i < filesToImport.length; i += CHUNK_SIZE) {
        const chunk = filesToImport.slice(i, i + CHUNK_SIZE);
        const res = await fetch('/api/import-exams', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ files: chunk, commit: true }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Import failed');
        }

        const resultFiles = (data.files || []) as Array<{
          file: string;
          department: string;
          imported: number;
          skipped: number;
          failed: number;
          total: number;
          error?: string;
        }>;

        const resultMap = new Map(resultFiles.map(rf => [rf.file, rf]));
        setProgress(prev =>
          prev.map(entry => {
            const updated = resultMap.get(entry.file);
            if (!updated) return entry;
            return {
              ...updated,
              status: updated.error ? ('error' as const) : ('done' as const),
            };
          }),
        );
      }

      invalidateQuestionsCache();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      setProgress(prev =>
        prev.map(p =>
          p.status === 'done'
            ? p
            : {
                ...p,
                status: 'error' as const,
                error: e instanceof Error ? e.message : 'Import failed',
              },
        ),
      );
    } finally {
      setIsImporting(false);
    }
  };

  if (authLoading || profileLoading) return <PageSkeleton />;

  const totalImported = progress
    .filter(p => p.status === 'done')
    .reduce((s, p) => s + p.imported, 0);
  const totalSkipped = progress
    .filter(p => p.status === 'done')
    .reduce((s, p) => s + p.skipped, 0);
  const totalFailed = progress.reduce(
    (s, p) => s + (p.status === 'error' ? Math.max(1, p.total) : p.failed),
    0,
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6 py-4 pb-20">
      <AdminPageHeader
        title="Bulk"
        accent="Import"
        subtitle="Scan local exam archives and batch-upsert into Supabase."
        actions={
          <button
            type="button"
            onClick={handleScan}
            disabled={isScanning || isImporting}
            className="btn-primary inline-flex items-center gap-2 text-label-xs disabled:opacity-50"
          >
            <FolderSearch className="w-4 h-4" />
            {isScanning ? 'Scanning...' : 'Scan Archive'}
          </button>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-error-container border border-error/30 text-on-error-container text-label-sm flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!scanData && !isScanning && (
        <div className="card p-12 sm:p-16 text-center space-y-4">
          <div className="text-5xl">📂</div>
          <h2 className="text-headline-xl-mobile font-bold text-on-surface">No Scan Loaded</h2>
          <p className="text-body-base text-on-surface-variant max-w-md mx-auto">
            Click <strong>Scan Archive</strong> to inspect JSON exam archives under{' '}
            <code className="text-primary font-mono">EXAMS_PATH</code> (defaults to{' '}
            <code className="text-primary font-mono">./Exit exam Questions</code>).
          </p>
        </div>
      )}

      {isScanning && <PageSkeleton />}

      {scanData && !isScanning && !isImporting && progress.length === 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="card p-5 text-center">
              <div className="text-headline-2xl font-bold text-on-surface">
                {scanData.totalDepartments}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-1">Archives</div>
            </div>
            <div className="card p-5 text-center">
              <div className="text-headline-2xl font-bold text-on-surface">
                {scanData.totalFiles}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-1">Exam Files</div>
            </div>
            <div className="card p-5 text-center">
              <div className="text-headline-2xl font-bold text-primary">
                {scanData.totalQuestions}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-1">Total Questions</div>
            </div>
            <div className="card p-5 text-center">
              <div className="text-headline-2xl font-bold text-secondary">
                {scanData.files
                  .filter(f => selectedDepts.has(f.department))
                  .reduce((s, f) => s + f.questionCount, 0)}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-1">Selected</div>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="p-5 border-b border-outline-variant flex items-center justify-between">
              <h3 className="text-body-base font-bold text-on-surface">Exam Archives</h3>
              <button
                type="button"
                onClick={toggleSelectAll}
                className="btn-secondary text-label-xs py-1.5 px-3"
              >
                {selectAll ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-5 max-h-96 overflow-y-auto">
              {scanData.departments.map(dept => {
                const deptFiles = scanData.files.filter(f => f.department === dept);
                const total = deptFiles.reduce((s, f) => s + f.questionCount, 0);
                const isSelected = selectedDepts.has(dept);
                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => toggleDept(dept)}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      isSelected
                        ? 'bg-primary-container/25 border-primary text-on-surface'
                        : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <div className="text-label-sm font-bold leading-tight mb-1">
                      {dept.replace(/-/g, ' ')}
                    </div>
                    <div className="text-label-xs">
                      {deptFiles.length} file{deptFiles.length !== 1 ? 's' : ''} · {total} Qs
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedDepts.size > 0 && (
            <div className="card overflow-hidden">
              <div className="p-5 border-b border-outline-variant">
                <h3 className="text-body-base font-bold text-on-surface">Selected Files Preview</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-label-sm">
                  <thead>
                    <tr className="border-b border-outline-variant text-on-surface-variant text-label-xs uppercase">
                      <th className="text-left p-3 pl-5">Archive</th>
                      <th className="text-left p-3">Year / Group</th>
                      <th className="text-left p-3">File</th>
                      <th className="text-right p-3 pr-5">Questions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scanData.files
                      .filter(f => selectedDepts.has(f.department))
                      .map(file => (
                        <tr
                          key={`${file.department}-${file.year}-${file.fileName}`}
                          className="border-b border-outline-variant/60 hover:bg-surface-container-low"
                        >
                          <td className="p-3 pl-5 font-semibold text-on-surface">
                            {file.department.replace(/-/g, ' ')}
                          </td>
                          <td className="p-3 text-on-surface-variant">{file.year}</td>
                          <td className="p-3 text-on-surface-variant">{file.fileName}</td>
                          <td className="p-3 pr-5 text-right font-bold text-primary">
                            {file.questionCount}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleImport}
            disabled={isImporting || selectedDepts.size === 0}
            className="btn-primary w-full py-3.5 inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            {isImporting
              ? 'Batch Importing...'
              : `Import ${selectedDepts.size} Archive${selectedDepts.size !== 1 ? 's' : ''} to Supabase`}
          </button>
        </>
      )}

      {progress.length > 0 && (
        <div className="card overflow-hidden">
          <div className="p-5 border-b border-outline-variant">
            <h3 className="text-body-base font-bold text-on-surface">Import Results</h3>
            <p className="text-label-xs text-on-surface-variant mt-1">
              {totalImported} saved · {totalSkipped} skipped (already present) · {totalFailed} failed
            </p>
          </div>

          {!isImporting && progress.some(p => p.status === 'done') && (
            <div className="m-5 p-4 rounded-xl bg-secondary-container/30 border border-secondary/30 flex items-center gap-3 text-secondary">
              <CheckCircle className="w-5 h-5 shrink-0" />
              <div className="text-label-sm font-medium">
                {totalImported} new questions imported. {totalSkipped > 0 && `${totalSkipped} skipped.`}
              </div>
            </div>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-outline-variant/60">
            {progress.map(entry => (
              <div key={entry.file} className="flex items-center gap-4 p-4 text-label-sm">
                <span>
                  {entry.status === 'done' && entry.failed === 0 && '✅'}
                  {entry.status === 'done' && entry.failed > 0 && '⚠️'}
                  {entry.status === 'importing' && '⏳'}
                  {entry.status === 'error' && '❌'}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-on-surface font-medium truncate">{entry.file}</div>
                  <div className="text-label-xs text-on-surface-variant">
                    {entry.status === 'done'
                      ? `${entry.imported} saved, ${entry.skipped} skipped, ${entry.failed} failed`
                      : entry.status === 'importing'
                        ? 'Importing on server...'
                        : `Error: ${entry.error || 'Unknown'}`}
                  </div>
                </div>
                {entry.status === 'done' && (
                  <div className="text-secondary font-bold text-label-xs whitespace-nowrap">
                    {entry.imported}/{entry.total}
                  </div>
                )}
              </div>
            ))}
          </div>

          {!isImporting && (
            <div className="p-5 border-t border-outline-variant">
              <button
                type="button"
                onClick={() => setProgress([])}
                className="btn-secondary text-label-xs"
              >
                Start New Import
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
