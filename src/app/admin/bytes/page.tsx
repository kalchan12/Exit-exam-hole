'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { isAdmin } from '@/lib/rbac';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import FolderCard from '@/components/admin/FolderCard';
import InlineCreator from '@/components/admin/InlineCreator';
import BytePreview from '@/components/admin/BytePreview';
import ByteConfigForm from '@/components/admin/ByteConfigForm';
import type { AdminMajor } from '@/components/admin/MajorSelect';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  getBytes,
  getCourses,
  saveCustomCourse,
  invalidateBytesCache,
  type Byte,
  saveCustomByte,
  deleteCustomByte,
} from '@/lib/dataLoader';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import {
  saveByteToSupabase,
  deleteByteFromSupabase,
  saveCourseToSupabase,
} from '@/lib/supabaseLoader';
import { fetchGitHubByte } from '@/lib/githubFetcher';
import { normalizeVideoUrlOrThrow, formatDate } from '@/lib/utils';
import { AlertCircle, CheckCircle, Search, RefreshCw, Pencil, Trash2 } from 'lucide-react';

type Tab = 'add' | 'list';
type SourceType = 'github' | 'video' | 'manual';

export default function AdminBytesPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, profileLoading } = useAuth();
  const [tab, setTab] = useState<Tab>('add');

  const [step, setStep] = useState(1);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [subTopic, setSubTopic] = useState('');
  const [title, setTitle] = useState('');
  const [major, setMajor] = useState<AdminMajor>('Both');
  const [sourceType, setSourceType] = useState<SourceType>('github');
  const [githubUrl, setGithubUrl] = useState('');
  const [manualContent, setManualContent] = useState('');
  const [relatedQuestionIdsText, setRelatedQuestionIdsText] = useState('');

  const [bytes, setBytes] = useState<Byte[]>([]);
  const [courses, setCourses] = useState<string[]>([]);
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState('');
  const [courseSearchQuery, setCourseSearchQuery] = useState('');

  const [previewData, setPreviewData] = useState<Partial<Byte> | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCourse, setFilterCourse] = useState('all');

  const [editingByteId, setEditingByteId] = useState<string | null>(null);
  const [originalDate, setOriginalDate] = useState<string>('');
  const [videoUrls, setVideoUrls] = useState<string[]>([]);
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [refreshingByteId, setRefreshingByteId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    invalidateBytesCache();
    const [fetchedBytes, fetchedCourses] = await Promise.all([getBytes(), getCourses()]);
    setBytes(fetchedBytes);
    setCourses(fetchedCourses);
  }, []);

  useEffect(() => {
    if (authLoading || profileLoading) return;
    if (!isAdmin(profile ?? user)) {
      router.replace('/dashboard');
      return;
    }
    loadData();
  }, [user, profile, authLoading, profileLoading, router, loadData]);

  const courseFolderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    bytes.forEach(b => {
      counts[b.topic] = (counts[b.topic] || 0) + 1;
    });
    return counts;
  }, [bytes]);

  const existingSubTopics = useMemo(() => {
    if (!selectedCourse) return [];
    const filtered = bytes.filter(b => b.topic === selectedCourse);
    return Array.from(new Set(filtered.map(b => b.sub_topic).filter((s): s is string => Boolean(s)))).sort();
  }, [bytes, selectedCourse]);

  const filteredCourses = useMemo(() => {
    return courses.filter(c => c.toLowerCase().includes(courseSearchQuery.toLowerCase()));
  }, [courses, courseSearchQuery]);

  const resetWizard = () => {
    setStep(1);
    setSelectedCourse('');
    setSubTopic('');
    setTitle('');
    setMajor('Both');
    setSourceType('github');
    setGithubUrl('');
    setManualContent('');
    setRelatedQuestionIdsText('');
    setPreviewData(null);
    setError('');
    setSuccess('');
    setIsAddingCourse(false);
    setNewCourseName('');
    setEditingByteId(null);
    setOriginalDate('');
    setVideoUrls([]);
    setNewVideoUrl('');
  };

  const handleCreateCourseFolder = async () => {
    const name = newCourseName.trim();
    if (!name) return;

    setIsFetching(true);
    setError('');
    try {
      saveCustomCourse(name);
      const { saveCourseToLocalFile } = await import('@/app/admin/actions');
      await saveCourseToLocalFile(name);
      if (isSupabaseConfigured()) {
        await saveCourseToSupabase(name);
      }

      setCourses(prev => [...prev.filter(c => c !== name), name].sort());
      setSelectedCourse(name);
      setStep(2);
      setNewCourseName('');
      setIsAddingCourse(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create new course folder.');
    } finally {
      setIsFetching(false);
    }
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

  const handleVerifyAndPreview = async () => {
    setError('');

    if (!title.trim()) {
      setError('Please provide a specific title for this byte.');
      return;
    }

    const finalVideoUrls = [...videoUrls];
    if (newVideoUrl.trim()) {
      try {
        const typedVideo = normalizeVideoUrlOrThrow(newVideoUrl.trim());
        if (!finalVideoUrls.includes(typedVideo)) finalVideoUrls.push(typedVideo);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invalid video URL.');
        return;
      }
    }

    if (sourceType === 'github') {
      if (!githubUrl.trim()) {
        setError('Please enter a GitHub Raw URL.');
        return;
      }
      setIsFetching(true);
      try {
        const result = await fetchGitHubByte(githubUrl, selectedCourse, true);
        setPreviewData({
          title: title.trim(),
          topic: selectedCourse,
          sub_topic: subTopic.trim() || 'General',
          content: result.content,
          images: result.images,
          source: 'GitHub',
          githubUrl: githubUrl.trim(),
          videoUrl: finalVideoUrls[0] || undefined,
          videoUrls: finalVideoUrls,
          major,
          date: originalDate || new Date().toISOString(),
        });
        setStep(3);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to fetch content from the provided GitHub link.',
        );
      } finally {
        setIsFetching(false);
      }
    } else if (sourceType === 'video') {
      if (finalVideoUrls.length === 0) {
        setError('Please enter at least one valid YouTube URL.');
        return;
      }
      setPreviewData({
        title: title.trim(),
        topic: selectedCourse,
        sub_topic: subTopic.trim() || 'General',
        content: `### Video Lesson: ${title.trim()}\nWatch the attached video resource below to learn about this subtopic.`,
        videoUrl: finalVideoUrls[0],
        videoUrls: finalVideoUrls,
        source: 'Local',
        major,
        date: originalDate || new Date().toISOString(),
      });
      setStep(3);
    } else {
      if (!manualContent.trim()) {
        setError('Please enter some markdown content.');
        return;
      }
      setPreviewData({
        title: title.trim(),
        topic: selectedCourse,
        sub_topic: subTopic.trim() || 'General',
        content: manualContent,
        videoUrl: finalVideoUrls[0] || undefined,
        videoUrls: finalVideoUrls,
        source: 'Local',
        major,
        date: originalDate || new Date().toISOString(),
      });
      setStep(3);
    }
  };

  const handlePublish = async () => {
    if (!previewData) return;
    setIsFetching(true);
    setError('');

    const parsedRelatedIds = relatedQuestionIdsText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    try {
      const byteItem: Byte = {
        id: editingByteId || `byte_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        topic: selectedCourse,
        sub_topic: previewData.sub_topic || 'General',
        title: previewData.title || title.trim(),
        content: previewData.content || '',
        images: previewData.images || [],
        videoUrl: previewData.videoUrls?.[0] || previewData.videoUrl || undefined,
        videoUrls: previewData.videoUrls || [],
        source: previewData.githubUrl ? 'GitHub' : 'Local',
        major,
        githubUrl: previewData.githubUrl,
        relatedQuestionIds: parsedRelatedIds,
        date: previewData.date || new Date().toISOString(),
      };

      saveCustomByte(byteItem);

      const { saveByteToLocalFile } = await import('@/app/admin/actions');
      const localResult = await saveByteToLocalFile(byteItem);
      if (!localResult.success && !localResult.readOnly) {
        throw new Error(localResult.error || 'Failed to save byte locally.');
      }

      let cloudOk = true;
      if (user && isSupabaseConfigured()) {
        cloudOk = await saveByteToSupabase(byteItem, user.id);
      } else if (localResult.readOnly) {
        throw new Error(localResult.error || 'Filesystem is read-only and Supabase is offline.');
      }

      if (localResult.readOnly && !cloudOk) {
        throw new Error('Failed to save byte to cloud (local filesystem is read-only).');
      }

      setSuccess(
        cloudOk
          ? editingByteId
            ? 'Byte updated & synced!'
            : 'Byte saved & synced!'
          : 'Byte saved locally (cloud sync paused/unavailable).',
      );
      setTimeout(async () => {
        await loadData();
        resetWizard();
        setTab('list');
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save byte content.');
    } finally {
      setIsFetching(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this learning byte permanently?')) return;

    setError('');
    setSuccess('');
    try {
      deleteCustomByte(id);

      const { deleteByteFromLocalFile } = await import('@/app/admin/actions');
      const localResult = await deleteByteFromLocalFile(id);
      if (!localResult.success && !localResult.readOnly) {
        throw new Error(localResult.error || 'Failed to delete byte locally.');
      }

      let cloudOk = true;
      if (isSupabaseConfigured()) {
        cloudOk = await deleteByteFromSupabase(id);
      } else if (localResult.readOnly) {
        throw new Error(localResult.error || 'Filesystem is read-only and Supabase is offline.');
      }

      if (localResult.readOnly && !cloudOk) {
        throw new Error('Failed to delete byte from cloud (local filesystem is read-only).');
      }

      setSuccess(
        cloudOk
          ? 'Byte deleted successfully.'
          : 'Byte deleted locally (cloud delete failed or offline).',
      );
      await loadData();
      setTimeout(() => setSuccess(''), 2500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete byte.');
    }
  };

  const handleStartEdit = (byte: Byte) => {
    setError('');
    setSuccess('');
    setEditingByteId(byte.id);
    setSelectedCourse(byte.topic);
    setSubTopic(byte.sub_topic || '');
    setTitle(byte.title);
    setMajor(byte.major || 'Both');
    setOriginalDate(byte.date || '');
    setRelatedQuestionIdsText((byte.relatedQuestionIds || []).join(', '));

    const initialVideoUrls = byte.videoUrls || (byte.videoUrl ? [byte.videoUrl] : []);
    setVideoUrls(initialVideoUrls);
    setNewVideoUrl('');
    setPreviewData(null);

    if (byte.githubUrl) {
      setSourceType('github');
      setGithubUrl(byte.githubUrl);
      setManualContent('');
    } else if (
      byte.videoUrl &&
      byte.content?.includes('Watch the attached video resource below')
    ) {
      setSourceType('video');
      setGithubUrl('');
      setManualContent('');
    } else {
      setSourceType('manual');
      setGithubUrl('');
      setManualContent(byte.content || '');
    }

    setStep(2);
    setTab('add');
  };

  const handleRefreshGitHubContent = async (byte: Byte) => {
    if (!byte.githubUrl) return;
    setError('');
    setSuccess('');
    setRefreshingByteId(byte.id);

    try {
      const result = await fetchGitHubByte(byte.githubUrl, byte.topic, true);
      const updatedByte: Byte = {
        ...byte,
        content: result.content,
        images: result.images || [],
      };

      saveCustomByte(updatedByte);
      const { saveByteToLocalFile } = await import('@/app/admin/actions');
      const localResult = await saveByteToLocalFile(updatedByte);
      if (!localResult.success && !localResult.readOnly) {
        throw new Error(localResult.error || 'Failed to save byte locally.');
      }

      let cloudOk = true;
      if (user && isSupabaseConfigured()) {
        cloudOk = await saveByteToSupabase(updatedByte, user.id);
      } else if (localResult.readOnly) {
        throw new Error(localResult.error || 'Filesystem is read-only and Supabase is offline.');
      }

      if (localResult.readOnly && !cloudOk) {
        throw new Error('Failed to sync refreshed byte to cloud (local filesystem is read-only).');
      }

      setSuccess(
        cloudOk
          ? `Refreshed "${byte.title}" from GitHub!`
          : `Refreshed "${byte.title}" locally (cloud sync unavailable).`,
      );
      await loadData();
      setTimeout(() => setSuccess(''), 2500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to refresh GitHub content.');
    } finally {
      setRefreshingByteId(null);
    }
  };

  const filteredBytes = useMemo(() => {
    return bytes.filter(b => {
      const matchSearch = searchQuery
        ? b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          b.topic.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (b.sub_topic && b.sub_topic.toLowerCase().includes(searchQuery.toLowerCase()))
        : true;
      const matchCourse = filterCourse !== 'all' ? b.topic === filterCourse : true;
      return matchSearch && matchCourse;
    });
  }, [bytes, searchQuery, filterCourse]);

  if (authLoading || profileLoading) return <PageSkeleton />;

  return (
    <div className="max-w-6xl mx-auto space-y-6 py-4 pb-20">
      <AdminPageHeader
        title={editingByteId ? 'Edit' : 'Byte'}
        accent={editingByteId ? 'Byte' : 'Manager'}
        subtitle={
          tab === 'add'
            ? `Step ${step} of 3: ${
                step === 1
                  ? 'Choose Course Folder'
                  : step === 2
                    ? 'Configure Byte Details'
                    : 'Preview & Publish'
              }`
            : `Manage existing learning bytes (${filteredBytes.length} loaded)`
        }
        tabs={[
          { id: 'add', label: editingByteId ? 'Editing Byte' : 'Add Byte' },
          { id: 'list', label: `View Bytes (${bytes.length})` },
        ]}
        activeTab={tab}
        onTabChange={t => {
          if (t === 'add' && tab !== 'add') resetWizard();
          setTab(t as Tab);
        }}
        actions={
          tab === 'add' && step > 1 ? (
            <button type="button" onClick={resetWizard} className="btn-secondary text-label-xs">
              ← {editingByteId ? 'Cancel Edit' : 'Restart'}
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
          <div className="flex items-center justify-center max-w-lg mx-auto py-2">
            {[1, 2, 3].map(num => {
              const disabled =
                (num === 2 && !selectedCourse) || (num === 3 && !previewData);
              return (
                <div key={num} className="flex items-center flex-1 last:flex-none">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setStep(num)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-label-xs font-bold transition-all disabled:opacity-40 ${
                      step === num
                        ? 'bg-primary text-on-primary ring-4 ring-primary/20'
                        : step > num
                          ? 'bg-secondary text-on-secondary'
                          : 'bg-surface-container text-on-surface-variant border border-outline-variant'
                    }`}
                  >
                    {step > num ? '✓' : num}
                  </button>
                  {num < 3 && (
                    <div
                      className={`h-0.5 flex-1 mx-2 ${
                        step > num ? 'bg-secondary' : 'bg-outline-variant'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {step === 1 && (
            <div className="space-y-6">
              <div className="card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-on-surface font-bold text-headline-xl-mobile mb-1">
                    Select Course Destination
                  </h3>
                  <p className="text-on-surface-variant text-label-sm">
                    Choose which course folder this learning byte belongs to.
                  </p>
                </div>
                <div className="w-full md:w-80">
                  <input
                    type="text"
                    value={courseSearchQuery}
                    onChange={e => setCourseSearchQuery(e.target.value)}
                    placeholder="Filter folders..."
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredCourses.map(course => (
                  <FolderCard
                    key={course}
                    name={course}
                    count={courseFolderCounts[course] || 0}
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
                  onAdd={handleCreateCourseFolder}
                  onCancel={() => setIsAddingCourse(false)}
                  onStart={() => setIsAddingCourse(true)}
                  placeholder="New folder name..."
                  buttonLabel="Create"
                  noun="New Folder"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <ByteConfigForm
              selectedCourse={selectedCourse}
              title={title}
              subTopic={subTopic}
              major={major}
              sourceType={sourceType}
              githubUrl={githubUrl}
              manualContent={manualContent}
              videoUrls={videoUrls}
              newVideoUrl={newVideoUrl}
              relatedQuestionIdsText={relatedQuestionIdsText}
              existingSubTopics={existingSubTopics}
              isFetching={isFetching}
              onTitleChange={setTitle}
              onSubTopicChange={setSubTopic}
              onMajorChange={setMajor}
              onSourceTypeChange={setSourceType}
              onGithubUrlChange={setGithubUrl}
              onManualContentChange={setManualContent}
              onNewVideoUrlChange={setNewVideoUrl}
              onRelatedQuestionIdsTextChange={setRelatedQuestionIdsText}
              onAddVideoUrl={handleAddVideoUrl}
              onRemoveVideoUrl={idx => setVideoUrls(prev => prev.filter((_, i) => i !== idx))}
              onBack={() => setStep(1)}
              onVerifyAndPreview={handleVerifyAndPreview}
            />
          )}

          {step === 3 && previewData && (
            <BytePreview
              previewData={previewData}
              isFetching={isFetching}
              onEdit={() => setStep(2)}
              onPublish={handlePublish}
            />
          )}
        </div>
      )}

      {tab === 'list' && (
        <div className="space-y-6">
          <div className="card p-4 flex flex-col sm:flex-row flex-wrap gap-3">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search bytes..."
                className="input-field pl-10"
              />
            </div>
            <select
              value={filterCourse}
              onChange={e => setFilterCourse(e.target.value)}
              className="input-field w-fit min-w-[180px]"
            >
              <option value="all">All Course Folders</option>
              {courses.map(course => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBytes.map(byte => (
              <div key={byte.id} className="card p-5 flex flex-col justify-between group">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <span className="badge-source">{byte.topic}</span>
                    {byte.sub_topic && (
                      <span className="badge bg-surface-container text-on-surface-variant">
                        {byte.sub_topic}
                      </span>
                    )}
                  </div>

                  <h3 className="text-body-base font-bold text-on-surface line-clamp-2 group-hover:text-primary transition-colors">
                    {byte.title}
                  </h3>

                  <p className="text-label-sm text-on-surface-variant line-clamp-2">
                    {byte.content || 'Video resource'}
                  </p>

                  <p className="text-label-xs text-on-surface-variant">
                    {byte.major || 'Both'} · {formatDate(byte.date) || 'System'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => router.push(`/bytes/view?id=${encodeURIComponent(byte.id)}`)}
                    className="text-label-xs font-bold text-primary hover:underline"
                  >
                    View Live →
                  </button>

                  <div className="flex items-center gap-1.5">
                    {byte.githubUrl && (
                      <button
                        type="button"
                        disabled={refreshingByteId === byte.id}
                        onClick={() => handleRefreshGitHubContent(byte)}
                        aria-label={`Refresh ${byte.title}`}
                        className="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-tertiary transition-colors opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${refreshingByteId === byte.id ? 'animate-spin' : ''}`}
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStartEdit(byte)}
                      aria-label={`Edit ${byte.title}`}
                      className="p-1.5 rounded-lg bg-surface-container hover:bg-primary-container text-on-surface-variant hover:text-primary transition-colors opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(byte.id)}
                      aria-label={`Delete ${byte.title}`}
                      className="p-1.5 rounded-lg bg-error-container/30 text-error hover:bg-error hover:text-on-error transition-colors opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {filteredBytes.length === 0 && (
              <div className="col-span-full card p-12 text-center text-on-surface-variant">
                No learning bytes found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
