'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useAuth } from '@/components/AuthProvider';
import { isAdmin } from '@/lib/rbac';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import FolderCard from '@/components/admin/FolderCard';
import InlineCreator from '@/components/admin/InlineCreator';
import MajorSelect, { type AdminMajor } from '@/components/admin/MajorSelect';
import VideoUrlManager from '@/components/admin/VideoUrlManager';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  getNotes,
  getCourses,
  saveCustomNote,
  deleteCustomNote,
  saveCustomCourse,
  invalidateNotesCache,
  type Note,
} from '@/lib/dataLoader';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import {
  saveNoteToSupabase,
  deleteNoteFromSupabase,
  saveCourseToSupabase,
} from '@/lib/supabaseLoader';
import { fetchGitHubNote } from '@/lib/githubFetcher';
import { normalizeVideoUrlOrThrow, formatDate } from '@/lib/utils';
import { AlertCircle, CheckCircle, Pencil, Trash2 } from 'lucide-react';

type Tab = 'add' | 'list';

export default function AdminNotesPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, profileLoading } = useAuth();
  const [tab, setTab] = useState<Tab>('add');
  const [step, setStep] = useState<1 | 2>(1);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const [major, setMajor] = useState<AdminMajor>('Both');
  const [title, setTitle] = useState('');
  const [courses, setCourses] = useState<string[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [githubUrl, setGithubUrl] = useState('');
  const [videoUrls, setVideoUrls] = useState<string[]>([]);
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [fetchedData, setFetchedData] = useState<Note | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [courseSearchQuery, setCourseSearchQuery] = useState('');

  const loadData = useCallback(async () => {
    invalidateNotesCache();
    const [fetchedNotes, fetchedCourses] = await Promise.all([getNotes(), getCourses()]);
    setNotes(fetchedNotes);
    setCourses(fetchedCourses);
    if (fetchedCourses.length > 0) {
      setSelectedCourse(prev => prev || fetchedCourses[0]);
    }
  }, []);

  useEffect(() => {
    if (authLoading || profileLoading) return;
    if (!isAdmin(profile ?? user)) {
      router.replace('/dashboard');
      return;
    }
    loadData();
  }, [user, profile, authLoading, profileLoading, router, loadData]);

  const filteredCourses = useMemo(() => {
    if (!courseSearchQuery) return courses;
    return courses.filter(c => c.toLowerCase().includes(courseSearchQuery.toLowerCase()));
  }, [courses, courseSearchQuery]);

  const resetFlow = () => {
    setStep(1);
    setEditingNoteId(null);
    setError('');
    setSuccess('');
    setFetchedData(null);
    setGithubUrl('');
    setVideoUrls([]);
    setNewVideoUrl('');
    setTitle('');
    setMajor('Both');
    setIsAddingCourse(false);
    setIsFetching(false);
  };

  const handleGitHubFetch = async () => {
    if (!githubUrl.trim() || !title.trim() || !selectedCourse) {
      setError('Please provide a Course, Title, and GitHub URL first.');
      return;
    }
    setIsFetching(true);
    setError('');
    try {
      const noteResult = await fetchGitHubNote(githubUrl, selectedCourse, true);
      setFetchedData(noteResult);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch from GitHub');
    } finally {
      setIsFetching(false);
    }
  };

  const handleAddCourse = async () => {
    if (!newCourseName.trim()) return;
    const name = newCourseName.trim();
    saveCustomCourse(name);

    try {
      const { saveCourseToLocalFile } = await import('@/app/admin/actions');
      await saveCourseToLocalFile(name);
      if (isSupabaseConfigured()) {
        await saveCourseToSupabase(name);
      }
    } catch (e) {
      console.warn('Course sync partial:', e);
    }

    setCourses(prev => [...prev.filter(c => c !== name), name].sort());
    setSelectedCourse(name);
    setNewCourseName('');
    setIsAddingCourse(false);
    setStep(2);
  };

  const handleAddVideoUrl = () => {
    if (!newVideoUrl.trim()) return;
    try {
      const normalized = normalizeVideoUrlOrThrow(newVideoUrl);
      if (videoUrls.includes(normalized)) {
        setError('This video is already in the list.');
        return;
      }
      setError('');
      setVideoUrls(prev => [...prev, normalized]);
      setNewVideoUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid video URL.');
    }
  };

  const handleStartEdit = (note: Note) => {
    setError('');
    setSuccess('');
    setEditingNoteId(note.id);
    setSelectedCourse(note.course || note.topic);
    setTitle(note.title);
    setMajor((note.major as AdminMajor) || 'Both');
    setGithubUrl(note.githubUrl || '');
    const initialVideos = note.videoUrls || (note.videoUrl ? [note.videoUrl] : []);
    setVideoUrls(initialVideos);
    setNewVideoUrl('');
    setFetchedData(note);
    setStep(2);
    setTab('add');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsFetching(true);

    try {
      if (!fetchedData) {
        throw new Error('Please fetch content from GitHub first.');
      }

      const finalVideos = [...videoUrls];
      if (newVideoUrl.trim()) {
        const normalized = normalizeVideoUrlOrThrow(newVideoUrl.trim());
        if (!finalVideos.includes(normalized)) finalVideos.push(normalized);
      }

      const noteItem: Note = {
        id: editingNoteId || `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        topic: selectedCourse,
        course: selectedCourse,
        title: title.trim(),
        body: fetchedData.body || '',
        images: fetchedData.images || [],
        source: githubUrl ? 'GitHub' : fetchedData.source || 'Local',
        label: fetchedData.label || 'Course Material',
        major,
        githubUrl: githubUrl.trim() || undefined,
        videoUrl: finalVideos[0] || undefined,
        videoUrls: finalVideos,
        date: new Date().toISOString(),
      };

      saveCustomNote(noteItem);

      const { saveNoteToLocalFile } = await import('@/app/admin/actions');
      const localResult = await saveNoteToLocalFile(noteItem);
      if (!localResult.success && !localResult.readOnly) {
        throw new Error(localResult.error || 'Failed to save note to local data file.');
      }

      let cloudNoteOk = true;
      if (user && isSupabaseConfigured()) {
        cloudNoteOk = await saveNoteToSupabase(noteItem, user.id);
      } else if (localResult.readOnly) {
        throw new Error(localResult.error || 'Filesystem is read-only and Supabase is offline.');
      }

      if (localResult.readOnly && !cloudNoteOk) {
        throw new Error('Failed to save note to cloud (local filesystem is read-only).');
      }

      setSuccess(
        cloudNoteOk
          ? editingNoteId
            ? 'Note updated & synced!'
            : 'Note published & synced!'
          : 'Note saved locally (cloud sync unavailable/paused).',
      );
      setTimeout(async () => {
        await loadData();
        resetFlow();
        setTab('list');
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setIsFetching(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this note permanently?')) return;
    setError('');
    setSuccess('');

    try {
      deleteCustomNote(id);

      const { deleteNoteFromLocalFile } = await import('@/app/admin/actions');
      const localRes = await deleteNoteFromLocalFile(id);
      if (!localRes.success && !localRes.readOnly) {
        throw new Error(localRes.error || 'Failed to remove note from local file.');
      }

      let cloudOk = true;
      if (isSupabaseConfigured()) {
        cloudOk = await deleteNoteFromSupabase(id);
      } else if (localRes.readOnly) {
        throw new Error(localRes.error || 'Filesystem is read-only and Supabase is offline.');
      }

      if (localRes.readOnly && !cloudOk) {
        throw new Error('Failed to remove note from cloud (local filesystem is read-only).');
      }

      setSuccess(
        cloudOk
          ? 'Note removed successfully.'
          : 'Note removed locally (cloud delete failed or offline).',
      );
      await loadData();
      setTimeout(() => setSuccess(''), 2500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to remove this note.');
    }
  };

  const filteredNotes = useMemo(() => {
    if (!searchQuery) return notes;
    const sq = searchQuery.toLowerCase();
    return notes.filter(
      n => n.title.toLowerCase().includes(sq) || n.topic.toLowerCase().includes(sq),
    );
  }, [notes, searchQuery]);

  const noteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    notes.forEach(n => {
      const key = n.course || n.topic;
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [notes]);

  if (authLoading || profileLoading) return <PageSkeleton />;

  return (
    <div className="max-w-6xl mx-auto space-y-6 py-4 pb-20">
      <AdminPageHeader
        title="Note"
        accent="Manager"
        subtitle={
          tab === 'add'
            ? editingNoteId
              ? `Editing note in ${selectedCourse}`
              : step === 1
                ? 'Step 1: Choose a Course'
                : `Step 2: Configure Note in ${selectedCourse}`
            : `${notes.length} notes loaded`
        }
        tabs={[
          { id: 'add', label: editingNoteId ? 'Editing Note' : 'Add Note' },
          { id: 'list', label: `View Notes (${notes.length})` },
        ]}
        activeTab={tab}
        onTabChange={t => {
          if (t === 'add' && tab !== 'add') resetFlow();
          setTab(t as Tab);
        }}
        actions={
          tab === 'add' && step > 1 ? (
            <button type="button" onClick={resetFlow} className="btn-secondary text-label-xs">
              ← {editingNoteId ? 'Cancel Edit' : 'Back to Courses'}
            </button>
          ) : undefined
        }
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

      {tab === 'add' && (
        <div className="space-y-6">
          {step === 1 && (
            <div className="space-y-6">
              <div className="card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-on-surface font-bold text-headline-xl-mobile mb-1">
                    Select Course
                  </h3>
                  <p className="text-on-surface-variant text-label-sm">
                    Choose which course this study note belongs to.
                  </p>
                </div>
                <div className="w-full md:w-80">
                  <input
                    type="text"
                    value={courseSearchQuery}
                    onChange={e => setCourseSearchQuery(e.target.value)}
                    placeholder="Filter courses..."
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredCourses.map(course => (
                  <FolderCard
                    key={course}
                    name={course}
                    count={noteCounts[course] || 0}
                    unitLabel="Note"
                    onClick={() => {
                      setSelectedCourse(course);
                      setStep(2);
                    }}
                  />
                ))}

                <InlineCreator
                  isAdding={isAddingCourse}
                  value={newCourseName}
                  onValueChange={setNewCourseName}
                  onAdd={handleAddCourse}
                  onCancel={() => setIsAddingCourse(false)}
                  onStart={() => setIsAddingCourse(true)}
                  placeholder="New course name..."
                  buttonLabel="Add"
                  noun="New Course"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="card p-6 sm:p-8 space-y-6">
              <div className="flex items-center gap-2 text-label-xs font-bold text-on-surface-variant bg-surface-container p-4 rounded-xl border border-outline-variant">
                <span>Course:</span>
                <span className="text-primary">{selectedCourse}</span>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="ml-auto btn-ghost text-label-xs py-1 px-2.5 border border-outline-variant"
                >
                  Change
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="note-title" className="label-text">
                      Title <span className="text-primary">*</span>
                    </label>
                    <input
                      id="note-title"
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder="E.g. Normalization in Database Design"
                      className="input-field"
                      required
                    />
                  </div>
                  <MajorSelect value={major} onChange={setMajor} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="note-github-url" className="label-text">
                      GitHub Markdown URL{' '}
                      {(!editingNoteId || Boolean(githubUrl.trim())) && (
                        <span className="text-primary">*</span>
                      )}
                    </label>
                    <input
                      id="note-github-url"
                      type="text"
                      value={githubUrl}
                      onChange={e => setGithubUrl(e.target.value)}
                      placeholder="https://raw.githubusercontent.com/.../note.md"
                      className="input-field"
                      required={!editingNoteId}
                    />
                    <p className="text-label-xs text-on-surface-variant mt-1">
                      Supports github.com/blob or raw.githubusercontent.com HTTPS links.
                    </p>
                  </div>

                  <VideoUrlManager
                    sourceType="github"
                    videoUrls={videoUrls}
                    newVideoUrl={newVideoUrl}
                    onNewVideoUrlChange={setNewVideoUrl}
                    onAdd={handleAddVideoUrl}
                    onRemove={idx => setVideoUrls(prev => prev.filter((_, i) => i !== idx))}
                  />
                </div>

                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={handleGitHubFetch}
                    disabled={isFetching}
                    className="btn-secondary"
                  >
                    {isFetching ? 'Fetching...' : 'Fetch & Preview'}
                  </button>
                </div>

                {fetchedData && (
                  <div className="p-6 rounded-xl bg-surface-container border border-outline-variant space-y-3">
                    <h4 className="text-primary font-bold text-label-xs uppercase tracking-wider">
                      Markdown Preview
                    </h4>
                    <div className="max-h-60 overflow-y-auto prose prose-sm max-w-none text-on-surface">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {fetchedData.body || '*No body content fetched.*'}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isFetching || !fetchedData}
                  className="btn-primary w-full py-3.5 disabled:opacity-50"
                >
                  {isFetching
                    ? 'Saving...'
                    : editingNoteId
                      ? 'Update Note'
                      : 'Publish Note'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {tab === 'list' && (
        <div className="space-y-4">
          <div className="card p-4">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="input-field max-w-xl"
              placeholder="Search by title or course..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredNotes.map(note => (
              <div
                key={note.id}
                className="card p-5 flex flex-col justify-between gap-4 group relative"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="badge-source">{note.source || 'Note'}</span>
                    <span className="text-label-xs text-on-surface-variant">
                      {formatDate(note.date)}
                    </span>
                  </div>
                  <h3 className="text-body-base font-bold text-on-surface line-clamp-2">
                    {note.title}
                  </h3>
                  <p className="text-label-xs text-on-surface-variant mt-1">
                    {note.course || note.topic} · {note.major || 'Both'}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-outline-variant">
                  <button
                    type="button"
                    onClick={() => router.push(`/notes/view?id=${encodeURIComponent(note.id)}`)}
                    className="text-label-xs font-bold text-primary hover:underline"
                  >
                    View Live →
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(note)}
                      aria-label={`Edit ${note.title}`}
                      className="p-1.5 rounded-lg bg-surface-container hover:bg-primary-container text-on-surface-variant hover:text-primary transition-colors opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(note.id)}
                      aria-label={`Delete ${note.title}`}
                      className="p-1.5 rounded-lg bg-error-container/30 text-error hover:bg-error hover:text-on-error transition-colors opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {filteredNotes.length === 0 && (
              <div className="col-span-full card p-12 text-center text-on-surface-variant">
                No notes found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
