'use client';

import { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useMounted } from '@/hooks/useMounted';
import Link from 'next/link';
import {
  getBytes,
  getCourses,
  deleteCustomByte,
  invalidateBytesCache,
  type Byte,
} from '@/lib/dataLoader';
import { deleteByteFromSupabase } from '@/lib/supabaseLoader';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { clearGitHubCache } from '@/lib/githubFetcher';
import { markSectionChecked } from '@/lib/notifications';
import { useAuth } from '@/components/AuthProvider';
import { isAdmin } from '@/lib/rbac';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  Search,
  RefreshCw,
  Folder,
  ChevronLeft,
  ChevronRight,
  Image,
  HelpCircle,
  Trash2,
} from 'lucide-react';

function BytesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const subjectFromUrl = searchParams.get('subject') || null;
  const subFromUrl = searchParams.get('sub') || null;
  const { user, profile } = useAuth();

  const [bytes, setBytes] = useState<Byte[]>([]);
  const [courses, setCourses] = useState<string[]>([]);
  const [currentSubject, setCurrentSubject] = useState<string | null>(subjectFromUrl);
  const [currentSubTopic, setCurrentSubTopic] = useState<string | null>(subFromUrl);
  const [majorFilter, setMajorFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const mounted = useMounted();
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setCurrentSubject(subjectFromUrl);
    setCurrentSubTopic(subFromUrl);
  }, [subjectFromUrl, subFromUrl]);

  const loadBytes = () => getBytes().then(setBytes);

  useEffect(() => {
    loadBytes();
    getCourses().then(setCourses);
    markSectionChecked('bytes');
  }, []);

  const navigateHierarchy = (subject: string | null, sub: string | null) => {
    setCurrentSubject(subject);
    setCurrentSubTopic(sub);
    if (subject && sub) {
      router.push(
        `/bytes?subject=${encodeURIComponent(subject)}&sub=${encodeURIComponent(sub)}`,
      );
    } else if (subject) {
      router.push(`/bytes?subject=${encodeURIComponent(subject)}`);
    } else {
      router.push('/bytes');
    }
  };

  const handleDelete = async (byteId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (deleteConfirm === byteId) {
      deleteCustomByte(byteId);
      if (userIsAdmin) {
        try {
          const { deleteByteFromLocalFile } = await import('@/app/admin/actions');
          await deleteByteFromLocalFile(byteId);
        } catch {
          /* ignore read-only local FS error when cloud delete applies */
        }
        if (isSupabaseConfigured()) {
          await deleteByteFromSupabase(byteId);
        }
        invalidateBytesCache();
      }
      setDeleteConfirm(null);
      loadBytes();
    } else {
      setDeleteConfirm(byteId);
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = setTimeout(() => setDeleteConfirm(null), 3000);
    }
  };

  const handleRefreshGithub = async () => {
    clearGitHubCache();
    await loadBytes();
  };

  const filteredBytes = useMemo(() => {
    let filtered = bytes;

    if (majorFilter !== 'all') {
      filtered = filtered.filter(b => b.major === majorFilter || b.major === 'Both');
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        b =>
          b.title.toLowerCase().includes(query) ||
          b.topic.toLowerCase().includes(query) ||
          b.content.toLowerCase().includes(query) ||
          (b.sub_topic && b.sub_topic.toLowerCase().includes(query)),
      );
    } else {
      if (currentSubject) {
        filtered = filtered.filter(b => b.topic === currentSubject);
      }
      if (currentSubTopic) {
        filtered = filtered.filter(b => (b.sub_topic || 'General') === currentSubTopic);
      }
    }

    return [...filtered].sort((a, b) => {
      const dateA = a.date ? new Date(a.date).getTime() : 0;
      const dateB = b.date ? new Date(b.date).getTime() : 0;
      return dateB - dateA;
    });
  }, [bytes, currentSubject, currentSubTopic, majorFilter, searchQuery]);

  const bytesForFolderCount = useMemo(() => {
    if (majorFilter === 'all') return bytes;
    return bytes.filter(b => b.major === majorFilter || b.major === 'Both');
  }, [bytes, majorFilter]);

  const subjectCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    bytesForFolderCount.forEach(b => {
      counts[b.topic] = (counts[b.topic] || 0) + 1;
    });
    return counts;
  }, [bytesForFolderCount]);

  const subTopics = useMemo(() => {
    if (!currentSubject) return [];
    const subjectBytes = bytesForFolderCount.filter(b => b.topic === currentSubject);
    const subSet = new Set(subjectBytes.map(b => b.sub_topic || 'General'));
    return Array.from(subSet).sort();
  }, [bytesForFolderCount, currentSubject]);

  const subTopicCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!currentSubject) return counts;
    const subjectBytes = bytesForFolderCount.filter(b => b.topic === currentSubject);
    subjectBytes.forEach(b => {
      const key = b.sub_topic || 'General';
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [bytesForFolderCount, currentSubject]);

  const topicColors: Record<string, { badge: string; gradient: string; icon: string }> = {
    Algorithms: {
      badge: 'text-purple-400 border-purple-500/40 bg-purple-500/20',
      gradient: 'from-purple-500/30 to-violet-600/30',
      icon: '⚡',
    },
    'Operating Systems': {
      badge: 'text-blue-400 border-blue-500/40 bg-blue-500/20',
      gradient: 'from-blue-500/30 to-indigo-600/30',
      icon: '💻',
    },
    'Database Systems': {
      badge: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/20',
      gradient: 'from-emerald-500/30 to-teal-600/30',
      icon: '🗄️',
    },
    Networking: {
      badge: 'text-orange-400 border-orange-500/40 bg-orange-500/20',
      gradient: 'from-orange-500/30 to-amber-600/30',
      icon: '🌐',
    },
  };

  const getTopicColor = (topic: string) => {
    return (
      topicColors[topic] || {
        badge: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/20',
        gradient: 'from-cyan-500/30 to-sky-600/30',
        icon: '📘',
      }
    );
  };

  const userIsAdmin = isAdmin(profile ?? user);

  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
        <div className="space-y-1">
          {currentSubject && !searchQuery && (
            <button
              onClick={() =>
                currentSubTopic
                  ? navigateHierarchy(currentSubject, null)
                  : navigateHierarchy(null, null)
              }
              className="inline-flex items-center gap-1.5 text-label-xs font-bold text-on-surface-variant hover:text-primary transition-colors mb-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              {currentSubTopic ? `Back to ${currentSubject}` : 'All Subjects'}
            </button>
          )}
          <h1 className="text-headline-2xl font-bold text-on-surface">Learning Bytes</h1>
          <p className="text-body-base text-on-surface-variant">
            {searchQuery
              ? `Found ${filteredBytes.length} bytes matching search`
              : !currentSubject
                ? `Structured index of ${courses.length} default & custom courses`
                : currentSubTopic
                  ? `${filteredBytes.length} modules in ${currentSubject} › ${currentSubTopic}`
                  : `${subTopics.length} sub-folders in ${currentSubject}`}
          </p>
        </div>

        {bytes.some(b => b.githubUrl) && (
          <button
            onClick={handleRefreshGithub}
            className="btn-ghost text-label-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh GitHub Cache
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
            placeholder="Search all learning bytes globally..."
            aria-label="Search learning bytes"
            className="input-field pl-10"
          />
        </div>
        <select
          value={majorFilter}
          onChange={e => setMajorFilter(e.target.value)}
          aria-label="Filter by major"
          className="input-field w-full sm:w-fit min-w-[130px]"
        >
          <option value="all">Any Major</option>
          <option value="CSE">CSE Focus</option>
          <option value="Software">Software Focus</option>
        </select>
      </div>

      {!mounted ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div key={i} className="card p-5 flex flex-col min-h-[150px] bg-surface-container-high" />
          ))}
        </div>
      ) : searchQuery ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredBytes.map(byte => (
            <ByteCard
              key={byte.id}
              byte={byte}
              canDelete={userIsAdmin || byte.source === 'Local'}
              onDelete={handleDelete}
              deleteConfirm={deleteConfirm}
              getTopicColor={getTopicColor}
            />
          ))}
          {filteredBytes.length === 0 && (
            <div className="col-span-full card p-12 text-center">
              <div className="text-4xl mb-4">🔍</div>
              <h3 className="text-headline-xl-mobile font-semibold text-on-surface mb-2">
                No Match Found
              </h3>
              <p className="text-on-surface-variant">
                Try relaxing your search terms or changing major filter.
              </p>
            </div>
          )}
        </div>
      ) : !currentSubject ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {courses.map(course => {
            const count = subjectCounts[course] || 0;
            return (
              <button
                key={course}
                onClick={() => navigateHierarchy(course, null)}
                className="text-left w-full"
              >
                <div className="card p-5 flex flex-col h-full min-h-[150px] cursor-pointer group transition-all duration-300">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Folder className="w-4 h-4 text-primary" />
                    </div>
                    <span className="block flex-1 min-w-0">
                      <span className="block text-body-base font-bold text-on-surface group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                        {course}
                      </span>
                    </span>
                  </div>

                  <div className="mt-auto pt-3 border-t border-outline-variant flex items-center justify-between text-label-sm font-bold tracking-wider text-on-surface-variant">
                    <span className="flex items-center gap-1">
                      <Folder className="w-3.5 h-3.5" />
                      {count} {count === 1 ? 'Byte' : 'Bytes'}
                    </span>
                    <span className="text-primary group-hover:translate-x-1 transition-transform flex items-center gap-0.5">
                      Open
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : !currentSubTopic ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {subTopics.map(sub => {
            const count = subTopicCounts[sub] || 0;
            return (
              <button
                key={sub}
                onClick={() => navigateHierarchy(currentSubject, sub)}
                className="text-left w-full"
              >
                <div className="card p-5 flex flex-col h-full min-h-[150px] cursor-pointer group transition-all duration-300">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Folder className="w-4 h-4 text-primary" />
                    </div>
                    <span className="block flex-1 min-w-0">
                      <span className="block text-body-base font-bold text-on-surface group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                        {sub}
                      </span>
                    </span>
                  </div>

                  <div className="mt-auto pt-3 border-t border-outline-variant flex items-center justify-between text-label-sm font-bold tracking-wider text-on-surface-variant">
                    <span className="flex items-center gap-1">
                      <Folder className="w-3.5 h-3.5" />
                      {count} {count === 1 ? 'Byte' : 'Bytes'}
                    </span>
                    <span className="text-primary group-hover:translate-x-1 transition-transform flex items-center gap-0.5">
                      Open
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
          {subTopics.length === 0 && (
            <div className="col-span-full card p-12 text-center">
              <div className="text-3xl mb-4 text-primary">📂</div>
              <h3 className="text-headline-xl-mobile font-semibold text-on-surface mb-2">
                Empty Folder
              </h3>
              <p className="text-on-surface-variant">
                There are no sub-topics created in this course yet.
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredBytes.map(byte => (
            <ByteCard
              key={byte.id}
              byte={byte}
              canDelete={userIsAdmin || byte.source === 'Local'}
              onDelete={handleDelete}
              deleteConfirm={deleteConfirm}
              getTopicColor={getTopicColor}
            />
          ))}
          {filteredBytes.length === 0 && (
            <div className="col-span-full card p-12 text-center">
              <div className="text-3xl mb-4 text-primary">⚡</div>
              <h3 className="text-headline-xl-mobile font-semibold text-on-surface mb-2">
                No Bytes
              </h3>
              <p className="text-on-surface-variant">
                No bytes in this sub-topic matching your filter.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ByteCard({
  byte,
  canDelete,
  onDelete,
  deleteConfirm,
  getTopicColor,
}: {
  byte: Byte;
  canDelete: boolean;
  onDelete: (id: string, e: React.MouseEvent) => void;
  deleteConfirm: string | null;
  getTopicColor: (topic: string) => { badge: string; gradient: string; icon: string };
}) {
  const colors = getTopicColor(byte.topic);
  return (
    <div className="relative group">
      <Link
        href={`/bytes/view?id=${encodeURIComponent(byte.id)}`}
        className="card p-5 transition-all duration-300 flex flex-col min-h-[180px] h-full"
      >
        <div className="mb-3">
          <div
            className={`w-10 h-10 rounded-xl bg-gradient-to-br ${colors.gradient} flex items-center justify-center text-base group-hover:scale-105 transition-transform`}
          >
            {colors.icon}
          </div>
        </div>
        <h3 className="text-body-base font-bold text-on-surface group-hover:text-primary transition-colors line-clamp-2 leading-snug mb-1">
          {byte.title}
        </h3>
        <p className="text-label-sm text-on-surface-variant line-clamp-1">{byte.topic}</p>

        <p className="text-label-sm text-on-surface-variant leading-relaxed line-clamp-2 flex-1 mt-1.5">
          {byte.content}
        </p>

        <div className="pt-3 border-t border-outline-variant flex items-center justify-between text-label-sm text-on-surface-variant mt-3">
          <div className="flex items-center gap-2">
            {byte.sub_topic && (
              <span className="px-2 py-0.5 rounded-md bg-surface-container font-medium">
                {byte.sub_topic}
              </span>
            )}
            {byte.major && byte.major !== 'Both' && (
              <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary font-medium">
                {byte.major}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {byte.relatedQuestionIds && byte.relatedQuestionIds.length > 0 && (
              <span className="flex items-center gap-1 font-bold text-primary">
                <HelpCircle className="w-3.5 h-3.5" />
                {byte.relatedQuestionIds.length}
              </span>
            )}
            {byte.images && byte.images.length > 0 && <Image className="w-3.5 h-3.5" />}
            <span className="text-primary opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity flex items-center gap-0.5 font-bold">
              Open
              <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      </Link>

      {canDelete && (
        <div className="absolute top-2 right-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity z-10">
          <button
            type="button"
            onClick={e => onDelete(byte.id, e)}
            title={deleteConfirm === byte.id ? 'Click again to confirm delete' : 'Delete byte'}
            aria-label={`Delete ${byte.title}`}
            className={`w-7 h-7 rounded-lg bg-surface-container flex items-center justify-center transition-all ${
              deleteConfirm === byte.id
                ? 'text-error'
                : 'text-on-surface-variant hover:text-error'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function BytesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BytesContent />
    </Suspense>
  );
}
