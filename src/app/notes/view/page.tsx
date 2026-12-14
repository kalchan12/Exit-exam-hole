'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getNotes, invalidateNotesCache, saveCustomNote, type Note } from '@/lib/dataLoader';
import { recordNoteCompleted, getProgress, syncProgressToRemote } from '@/lib/progressManager';
import { useAuth } from '@/components/AuthProvider';
import { isAdmin } from '@/lib/rbac';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { saveNoteToSupabase } from '@/lib/supabaseLoader';
import { fetchGitHubNote } from '@/lib/githubFetcher';
import { extractChapterNum, formatDate } from '@/lib/utils';
import {
  normalizeYouTubeEmbedUrl,
  toSafeHref,
  toSafeImageUrl,
} from '@/lib/sanitizeUrl';
import SafeMarkdown from '@/components/ui/SafeMarkdown';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Edit,
  CheckCircle,
  Video,
  ExternalLink,
} from 'lucide-react';

function NoteViewContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const router = useRouter();

  const [note, setNote] = useState<Note | null>(null);
  const [allNotes, setAllNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, profile } = useAuth();
  const [isCompleted, setIsCompleted] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [videoError, setVideoError] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState('');

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    getNotes().then(async notes => {
      const sorted = [...notes].sort(
        (a, b) => extractChapterNum(a.title) - extractChapterNum(b.title),
      );
      setAllNotes(sorted);
      let foundNote = sorted.find(n => n.id === id) || null;

      if (foundNote && !foundNote.body && foundNote.githubUrl) {
        try {
          const fresh = await fetchGitHubNote(foundNote.githubUrl, foundNote.topic);
          foundNote = { ...foundNote, body: fresh.body || '', images: fresh.images };
        } catch {
          console.error('Failed to auto-fetch GitHub note');
        }
      }

      setNote(foundNote);
      setLoading(false);
    });
  }, [id]);

  useEffect(() => {
    if (id) {
      const state = getProgress();
      setIsCompleted(Boolean(state.completedNotes?.[id]));
    }
  }, [id]);

  const courseNotes = useMemo(() => {
    if (!note) return [];
    return allNotes.filter(n => (n.course || n.topic) === (note.course || note.topic));
  }, [allNotes, note]);

  const currentIndex = courseNotes.findIndex(n => n.id === id);
  const prevNote = currentIndex > 0 ? courseNotes[currentIndex - 1] : null;
  const nextNote =
    currentIndex >= 0 && currentIndex < courseNotes.length - 1
      ? courseNotes[currentIndex + 1]
      : null;

  const canEditNote = Boolean(isAdmin(profile ?? user) || note?.source === 'Local');

  const goNext = () => {
    if (!id || !nextNote) return;
    if (!isCompleted) {
      recordNoteCompleted(id);
      if (user) syncProgressToRemote(user.id);
    }
    router.push(`/notes/view?id=${encodeURIComponent(nextNote.id)}`);
  };

  const goPrev = () => {
    if (!prevNote) return;
    router.push(`/notes/view?id=${encodeURIComponent(prevNote.id)}`);
  };

  const handleComplete = () => {
    if (!id || isCompleted) return;
    recordNoteCompleted(id);
    setIsCompleted(true);
    if (user) syncProgressToRemote(user.id);
  };

  const handleRefresh = async () => {
    if (!note?.githubUrl || isRefreshing) return;
    setIsRefreshing(true);
    setRefreshMsg('');
    try {
      const fresh = await fetchGitHubNote(note.githubUrl, note.topic, true);
      const updated = {
        ...note,
        body: fresh.body || '',
        images: fresh.images,
        date: new Date().toISOString(),
      };
      setNote(updated);
      if (isAdmin(profile ?? user)) {
        saveCustomNote(updated);
      }
      setRefreshMsg('Synced from GitHub!');
      setTimeout(() => setRefreshMsg(''), 3000);
    } catch {
      setRefreshMsg('Refresh failed');
      setTimeout(() => setRefreshMsg(''), 3000);
    } finally {
      setIsRefreshing(false);
    }
  };

  const persistUpdatedNote = async (updated: Note) => {
    saveCustomNote(updated);
    invalidateNotesCache();
    if (isAdmin(profile ?? user)) {
      try {
        const { saveNoteToLocalFile } = await import('@/app/admin/actions');
        await saveNoteToLocalFile(updated);
      } catch {
        /* ignore read-only FS errors */
      }
      if (user && isSupabaseConfigured()) {
        await saveNoteToSupabase(updated, user.id);
      }
    }
  };

  const handleEditSave = async () => {
    if (!note || !editVideoUrl.trim()) return;
    const normalized = normalizeYouTubeEmbedUrl(editVideoUrl.trim());
    if (!normalized) {
      setVideoError('Please enter a valid YouTube URL (youtube.com or youtu.be).');
      return;
    }
    setVideoError('');
    const currentUrls = note.videoUrls || (note.videoUrl ? [note.videoUrl] : []);
    if (currentUrls.includes(normalized)) return;
    const newUrls = [...currentUrls, normalized];
    const updated = { ...note, videoUrls: newUrls, videoUrl: newUrls[0] };
    setNote(updated);
    setEditVideoUrl('');
    await persistUpdatedNote(updated);
  };

  const handleRemoveVideo = async (videoToRemove: string) => {
    if (!note) return;
    const currentUrls = note.videoUrls || (note.videoUrl ? [note.videoUrl] : []);
    const newUrls = currentUrls.filter(v => normalizeYouTubeEmbedUrl(v) !== videoToRemove && v !== videoToRemove);
    const updated = { ...note, videoUrls: newUrls, videoUrl: newUrls[0] || undefined };
    setNote(updated);
    await persistUpdatedNote(updated);
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-6 max-w-4xl mx-auto py-4">
        <div className="h-8 bg-surface-container-highest w-24 rounded-lg" />
        <div className="h-10 bg-surface-container-highest rounded-xl w-2/3" />
        <div className="h-64 bg-surface-container-highest rounded-xl w-full" />
      </div>
    );
  }

  if (!note) {
    return (
      <div className="max-w-4xl mx-auto text-center py-20">
        <h2 className="text-headline-2xl font-bold text-on-surface mb-4">Note not found</h2>
        <button onClick={() => router.push('/notes')} className="btn-primary">
          Return to Notes
        </button>
      </div>
    );
  }

  const bodyContent = note.body || '*This note has no content.*';
  const rawVideos =
    note.videoUrls && note.videoUrls.length > 0
      ? note.videoUrls
      : note.videoUrl
        ? [note.videoUrl]
        : [];
  const safeVideos = rawVideos
    .map(v => normalizeYouTubeEmbedUrl(v))
    .filter((v): v is string => Boolean(v));
  const extraImages = (note.images || [])
    .filter(img => !bodyContent.includes(img))
    .map(img => toSafeImageUrl(img))
    .filter((img): img is string => Boolean(img));

  return (
    <div className="max-w-5xl mx-auto pb-16">
      <div className="card mt-4 relative overflow-x-clip">
        {/* Sticky header */}
        <div className="sticky top-0 z-30 bg-surface/85 backdrop-blur-xl border-b border-outline-variant p-4 sm:px-8 rounded-t-xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link
                href={`/notes?course=${encodeURIComponent(note.course || note.topic)}`}
                className="inline-flex items-center gap-2 text-label-xs font-bold text-on-surface-variant hover:text-primary transition-all"
              >
                <div className="w-7 h-7 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </div>
                <span className="hidden sm:inline">Library</span>
              </Link>
              {note.githubUrl && (
                <button
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="ml-2 inline-flex items-center gap-1.5 text-label-xs font-bold text-on-surface-variant hover:text-primary bg-surface-container border border-outline-variant rounded-lg px-2.5 py-1.5 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  {isRefreshing ? 'Syncing...' : 'Sync'}
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 min-w-0">
              {refreshMsg && (
                <span className="text-label-xs font-bold text-secondary animate-in fade-in">
                  {refreshMsg}
                </span>
              )}
              {canEditNote && (
                <button
                  onClick={() => setIsEditing(!isEditing)}
                  className="inline-flex items-center gap-1.5 text-label-xs font-bold text-on-surface-variant hover:text-primary bg-surface-container border border-outline-variant rounded-lg px-2.5 py-1.5 transition-all"
                >
                  <Edit className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
              <span className="text-label-xs text-on-surface-variant truncate">
                {note.course || note.topic}
              </span>
            </div>
          </div>
        </div>

        {/* Edit Panel */}
        {isEditing && canEditNote && (
          <div className="p-6 sm:px-8 border-b border-outline-variant bg-surface-container animate-in fade-in slide-in-from-top-2">
            <h4 className="text-label-xs font-bold tracking-wider text-on-surface-variant mb-3">
              Add Video URL
            </h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={editVideoUrl}
                onChange={e => setEditVideoUrl(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleEditSave();
                  }
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                aria-label="Add Video URL"
                className="input-field"
              />
              <button onClick={handleEditSave} className="btn-primary text-label-xs shrink-0">
                Add Video
              </button>
            </div>
            {videoError && <p className="text-label-xs text-error mt-2">{videoError}</p>}
            {safeVideos.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {safeVideos.map((v, i) => (
                  <span
                    key={v}
                    className="inline-flex items-center gap-1.5 text-label-xs px-2.5 py-1 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface-variant"
                  >
                    <span>Video {i + 1}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveVideo(v)}
                      aria-label={`Remove Video ${i + 1}`}
                      className="text-error hover:underline font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Hero Header */}
        <div className="p-8 sm:p-10 pb-0">
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <span className="badge-source text-label-xs font-bold">
              {note.course || note.topic}
            </span>
            <div className="h-1 w-1 rounded-full bg-outline-variant" />
            <span className="text-label-xs text-on-surface-variant font-medium">
              {formatDate(note.date) || 'Undated'}
            </span>
            {note.label && (
              <span className="badge bg-surface-container border border-outline-variant text-on-surface-variant text-label-xs font-bold">
                {note.label}
              </span>
            )}
          </div>
          <h1 className="text-headline-3xl font-bold text-on-surface leading-tight tracking-tight mb-6">
            {note.title}
          </h1>
          {note.summary && (
            <div className="relative pl-5 py-1 mb-8">
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-full" />
              <p className="text-body-base text-on-surface-variant font-medium leading-relaxed max-w-4xl">
                {note.summary}
              </p>
            </div>
          )}
          <div className="h-px w-full bg-gradient-to-r from-outline-variant via-outline-variant/30 to-transparent" />
        </div>

        {/* Full content */}
        <div className="p-8 sm:p-10">
          <div className="prose max-w-none text-on-surface leading-relaxed text-body-base prose-headings:text-on-surface prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary prose-pre:bg-surface-container prose-pre:border prose-pre:border-outline-variant prose-a:text-primary">
            <SafeMarkdown
              content={bodyContent}
              sourceGitHubUrl={note.githubUrl}
              imgClassName="rounded-xl border border-outline-variant max-h-96 object-contain shadow-sm my-4"
              imgAltFallback="Note diagram"
            />
          </div>

          {extraImages.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-4 border-t border-outline-variant pt-6">
              {extraImages.map((img, i) => (
                <img
                  key={i}
                  src={img}
                  alt={`Attachment ${i + 1}`}
                  className="rounded-xl border border-outline-variant max-h-96 object-contain shadow-sm"
                />
              ))}
            </div>
          )}

          {note.links && note.links.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-3 border-t border-outline-variant pt-6">
              <h4 className="w-full text-label-xs font-semibold text-on-surface-variant tracking-wider mb-2">
                Attached Links
              </h4>
              {note.links.map((link, i) => {
                const safeLink = toSafeHref(link);
                if (safeLink === '#') return null;
                return (
                  <a
                    key={i}
                    href={safeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-label-sm text-primary hover:text-on-surface bg-surface-container hover:bg-surface-container-high border border-outline-variant rounded-lg px-4 py-2 transition-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Link {note.links!.length > 1 ? i + 1 : ''}
                  </a>
                );
              })}
            </div>
          )}

          {safeVideos.length > 0 && (
            <div className="mt-8 border-t border-outline-variant pt-6">
              <h4 className="text-label-xs font-bold tracking-wider text-on-surface-variant mb-4 flex items-center gap-1.5">
                <Video className="w-4 h-4 text-secondary" />
                Video Lesson{safeVideos.length > 1 ? 's' : ''}
              </h4>
              <div className="space-y-4">
                {safeVideos.map((vurl, idx) => (
                  <div
                    key={idx}
                    className="aspect-video rounded-xl overflow-hidden shadow-sm border border-outline-variant bg-black"
                  >
                    <iframe
                      src={vurl}
                      className="w-full h-full"
                      sandbox="allow-scripts allow-same-origin allow-presentation"
                      allowFullScreen
                      title={`Video Lesson ${idx + 1}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-10 flex flex-col items-center justify-center p-8 rounded-xl bg-surface-container border border-outline-variant text-center relative overflow-hidden">
            {isCompleted ? (
              <div className="flex flex-col items-center animate-in fade-in zoom-in duration-500">
                <div className="w-14 h-14 rounded-xl bg-secondary-fixed-dim/30 flex items-center justify-center mb-4 border border-secondary/30">
                  <CheckCircle className="w-7 h-7 text-secondary" />
                </div>
                <h3 className="text-headline-xl-mobile font-bold text-on-surface mb-2">
                  Note Mastered!
                </h3>
                <p className="text-body-base text-on-surface-variant max-w-xs">
                  Excellent work. This note is now part of your knowledge base.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <h3 className="text-headline-xl-mobile font-bold text-on-surface mb-2">
                  Finished Reading?
                </h3>
                <p className="text-body-base text-on-surface-variant mb-6 max-w-sm">
                  Mark this as completed to update your progress and move towards your goal.
                </p>
                <button
                  onClick={handleComplete}
                  className="btn-primary inline-flex items-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  Mark as Completed
                </button>
              </div>
            )}
          </div>

          {(prevNote || nextNote) && (
            <div className="mt-8 pt-6 border-t border-outline-variant flex items-center justify-between gap-4">
              {prevNote ? (
                <button
                  onClick={goPrev}
                  className="btn-secondary inline-flex items-center gap-2 text-label-sm"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous Chapter
                </button>
              ) : (
                <div />
              )}
              {nextNote && (
                <button
                  onClick={goNext}
                  className="btn-primary inline-flex items-center gap-2 text-label-sm"
                >
                  Next Chapter
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NoteViewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NoteViewContent />
    </Suspense>
  );
}
