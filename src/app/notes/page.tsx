'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useMounted } from '@/hooks/useMounted';
import Link from 'next/link';
import { getNotes, getCourses, type Note } from '@/lib/dataLoader';
import { getProgress } from '@/lib/progressManager';
import { markSectionChecked, getUnreadCount } from '@/lib/notifications';
import { extractChapterNum, formatDate } from '@/lib/utils';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import { BookOpen, Search, ChevronLeft, ChevronRight, CheckCircle, Video } from 'lucide-react';

const TOPIC_COLORS: Record<string, string> = {
  'Fundamentals of Programming': 'from-amber-500/30 to-orange-500/30 border-amber-500/40',
  'Data Structures & Algorithms': 'from-blue-500/30 to-indigo-500/30 border-blue-500/40',
  'Object Oriented Programming': 'from-emerald-500/30 to-teal-500/30 border-emerald-500/40',
  'Database Systems': 'from-sky-500/30 to-blue-500/30 border-sky-500/40',
  'Fundamentals of Software Engineering': 'from-yellow-500/30 to-amber-500/30 border-yellow-500/40',
  'Microcomputer & Interfacing': 'from-slate-500/30 to-gray-500/30 border-slate-500/40',
  'Operating Systems': 'from-rose-500/30 to-red-500/30 border-rose-500/40',
  'Digital Logic Design': 'from-violet-500/30 to-purple-500/30 border-violet-500/40',
  'Computer Architecture & Organization': 'from-red-500/30 to-rose-500/30 border-red-500/40',
  'Data Communication and Computer Networks': 'from-orange-500/30 to-yellow-500/30 border-orange-500/40',
  'Computer Systems Security': 'from-lime-500/30 to-green-500/30 border-lime-500/40',
  'Distributed Systems': 'from-cyan-500/30 to-teal-500/30 border-cyan-500/40',
  'Compiler Design': 'from-indigo-500/30 to-violet-500/30 border-indigo-500/40',
  'Introduction to Artificial Intelligence': 'from-fuchsia-500/30 to-pink-500/30 border-fuchsia-500/40',
};

const TOPIC_ICONS: Record<string, string> = {
  'Fundamentals of Programming': '💻',
  'Data Structures & Algorithms': '⚡',
  'Object Oriented Programming': '🎯',
  'Database Systems': '🗄️',
  'Fundamentals of Software Engineering': '📐',
  'Microcomputer & Interfacing': '🔌',
  'Operating Systems': '🖥️',
  'Digital Logic Design': '🔲',
  'Computer Architecture & Organization': '🏗️',
  'Data Communication and Computer Networks': '🌐',
  'Computer Systems Security': '🔒',
  'Distributed Systems': '🌍',
  'Compiler Design': '⚙️',
  'Introduction to Artificial Intelligence': '🤖',
};

function NotesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const courseFromUrl = searchParams.get('course') || null;

  const [notes, setNotes] = useState<Note[]>([]);
  const [courses, setCourses] = useState<string[]>([]);
  const [topicFilter, setTopicFilter] = useState('all');
  const [labelFilter, setLabelFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [searchQuery, setSearchQuery] = useState('');
  const mounted = useMounted();
  const [loaded, setLoaded] = useState(false);
  const [completedNotes, setCompletedNotes] = useState<Record<string, boolean>>({});
  const [selectedCourse, setSelectedCourse] = useState<string | null>(courseFromUrl);
  const [unreadCourseCounts, setUnreadCourseCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    setSelectedCourse(courseFromUrl);
  }, [courseFromUrl]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getNotes(), getCourses()]).then(([fetchedNotes, fetchedCourses]) => {
      if (cancelled) return;
      setNotes(fetchedNotes);
      setCourses(fetchedCourses);
      setCompletedNotes(getProgress().completedNotes || {});

      // Compute unread counts BEFORE marking section checked
      const counts: Record<string, number> = {};
      for (const note of fetchedNotes) {
        const key = note.course || note.topic || 'Uncategorized';
        if (!counts[key]) counts[key] = 0;
      }
      for (const courseKey of Object.keys(counts)) {
        const courseItems = fetchedNotes.filter(
          n => (n.course || n.topic || 'Uncategorized') === courseKey,
        );
        const unread = getUnreadCount('notes', courseItems);
        if (unread > 0) counts[courseKey] = unread;
      }
      setUnreadCourseCounts(counts);
      markSectionChecked('notes');
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectCourse = (course: string | null) => {
    setSelectedCourse(course);
    if (course) {
      router.push(`/notes?course=${encodeURIComponent(course)}`);
    } else {
      router.push('/notes');
    }
  };

  const filteredNotes = useMemo(() => {
    let filtered = notes;
    if (topicFilter !== 'all') filtered = filtered.filter(n => n.topic === topicFilter || n.course === topicFilter);
    if (labelFilter !== 'all') filtered = filtered.filter(n => n.label === labelFilter);
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        n =>
          n.title.toLowerCase().includes(query) ||
          (n.course && n.course.toLowerCase().includes(query)) ||
          (n.summary && n.summary.toLowerCase().includes(query)) ||
          (n.body && n.body.toLowerCase().includes(query)) ||
          (n.key_points && n.key_points.some(kp => kp.toLowerCase().includes(query))),
      );
    }
    return filtered;
  }, [notes, topicFilter, labelFilter, searchQuery]);

  const sortedCourseNotes = useMemo(() => {
    const map: Record<string, Note[]> = {};
    for (const course of courses) {
      map[course] = [];
    }
    for (const note of filteredNotes) {
      const key = note.course || note.topic || 'Uncategorized';
      if (!map[key]) map[key] = [];
      map[key].push(note);
    }
    const result: Record<string, Note[]> = {};
    for (const [course, courseNotes] of Object.entries(map)) {
      result[course] = [...courseNotes].sort((a, b) => {
        const numA = extractChapterNum(a.title);
        const numB = extractChapterNum(b.title);
        return sortOrder === 'asc' ? numA - numB : numB - numA;
      });
    }
    return result;
  }, [courses, filteredNotes, sortOrder]);

  const allLabels = useMemo(
    () => Array.from(new Set(notes.map(n => n.label).filter(Boolean))) as string[],
    [notes],
  );

  const hasActiveFilters = Boolean(searchQuery) || topicFilter !== 'all' || labelFilter !== 'all';

  const visibleCourses = useMemo(() => {
    const allKeys = Array.from(new Set([...courses, ...Object.keys(sortedCourseNotes)]));
    if (!hasActiveFilters) return allKeys;
    return allKeys.filter(c => (sortedCourseNotes[c]?.length || 0) > 0);
  }, [courses, sortedCourseNotes, hasActiveFilters]);

  if (selectedCourse) {
    const courseNotes = sortedCourseNotes[selectedCourse] || [];
    const colors = TOPIC_COLORS[selectedCourse] || 'from-gray-500/20 to-gray-600/20 border-gray-500/30';
    const icon = TOPIC_ICONS[selectedCourse] || '📖';
    const hasCourseFilters = Boolean(searchQuery || labelFilter !== 'all');

    return (
      <div className="space-y-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => selectCourse(null)}
              aria-label="Back to all courses"
              className="w-9 h-9 rounded-xl bg-surface-container border border-outline-variant flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${colors} flex items-center justify-center text-lg shrink-0`}>
              {icon}
            </div>
            <div>
              <h1 className="text-headline-xl-mobile font-bold text-on-surface">{selectedCourse}</h1>
              <p className="text-label-sm text-on-surface-variant">
                {courseNotes.length} chapter{courseNotes.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>

          {hasCourseFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setLabelFilter('all');
              }}
              className="text-label-xs font-semibold text-primary hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="card p-3 flex flex-col sm:flex-row flex-wrap gap-3">
          <div className="flex-1 min-w-[180px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={`Search in ${selectedCourse}...`}
              aria-label={`Search chapters in ${selectedCourse}`}
              className="input-field pl-10"
            />
          </div>
          <select
            value={labelFilter}
            onChange={e => setLabelFilter(e.target.value)}
            aria-label="Filter chapters by label"
            className="input-field w-full sm:w-fit min-w-[130px]"
          >
            <option value="all">All Labels</option>
            <option value="Course Material">Course Material</option>
            <option value="Syllabus">Syllabus</option>
            <option value="Short Note">Short Note</option>
            {allLabels
              .filter(l => !['Course Material', 'Syllabus', 'Short Note'].includes(l))
              .map(l => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
          </select>
          <select
            value={sortOrder}
            onChange={e => setSortOrder(e.target.value as 'asc' | 'desc')}
            aria-label="Sort chapter order"
            className="input-field w-full sm:w-fit min-w-[130px]"
          >
            <option value="asc">Chapter 1 → N</option>
            <option value="desc">Chapter N → 1</option>
          </select>
        </div>

        {courseNotes.length === 0 && (
          <div className="card p-12 text-center">
            <p className="text-on-surface-variant italic">No chapters in this course yet.</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {courseNotes.map(note => {
            const isCompleted = completedNotes[note.id];
            return (
              <Link
                key={note.id}
                href={`/notes/view?id=${encodeURIComponent(note.id)}`}
                className="card p-4 hover:border-primary-fixed-dim transition-all duration-300 flex flex-col min-h-[160px] group"
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${colors} flex items-center justify-center text-sm shrink-0 group-hover:scale-105 transition-transform`}>
                    {icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-body-base font-bold text-on-surface group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                      {note.title}
                    </h3>
                  </div>
                </div>

                {note.summary && (
                  <p className="text-label-sm text-on-surface-variant leading-relaxed line-clamp-2 mb-3 flex-1">
                    {note.summary}
                  </p>
                )}

                <div className="mt-auto pt-3 border-t border-outline-variant flex items-center justify-between text-label-sm font-bold tracking-wider text-on-surface-variant">
                  <div className="flex items-center gap-2">
                    <span>{formatDate(note.date) || 'Undated'}</span>
                    {(note.videoUrl || (note.videoUrls && note.videoUrls.length > 0)) && (
                      <Video className="w-3.5 h-3.5 text-secondary" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {isCompleted && <CheckCircle className="w-3.5 h-3.5 text-secondary" />}
                    {note.label && (
                      <span className="badge bg-surface-container text-on-surface-variant">
                        {note.label}
                      </span>
                    )}
                    <span className="text-primary group-hover:translate-x-1 transition-transform flex items-center gap-0.5">
                      Open
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-4">
      <div>
        <h1 className="text-headline-2xl font-bold text-on-surface">Study Notes</h1>
        <p className="text-body-base text-on-surface-variant mt-1">
          {notes.length} chapters across {courses.length} courses
        </p>
      </div>

      <div className="card p-4 flex flex-col sm:flex-row flex-wrap gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search notes..."
            aria-label="Search notes"
            className="input-field pl-10"
          />
        </div>
        <select
          value={topicFilter}
          onChange={e => setTopicFilter(e.target.value)}
          aria-label="Filter notes by course"
          className="input-field w-full sm:w-fit min-w-[140px]"
        >
          <option value="all">All Courses</option>
          {courses.map(t => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={labelFilter}
          onChange={e => setLabelFilter(e.target.value)}
          aria-label="Filter notes by label"
          className="input-field w-full sm:w-fit min-w-[130px]"
        >
          <option value="all">All Labels</option>
          <option value="Course Material">Course Material</option>
          <option value="Syllabus">Syllabus</option>
          <option value="Short Note">Short Note</option>
          {allLabels
            .filter(l => !['Course Material', 'Syllabus', 'Short Note'].includes(l))
            .map(l => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
        </select>
        <select
          value={sortOrder}
          onChange={e => setSortOrder(e.target.value as 'asc' | 'desc')}
          aria-label="Sort chapter order"
          className="input-field w-full sm:w-fit min-w-[130px]"
        >
          <option value="asc">Chapter 1 → N</option>
          <option value="desc">Chapter N → 1</option>
        </select>
      </div>

      {!mounted || !loaded ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div key={i} className="card p-5 flex flex-col min-h-[150px]">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-surface-container-highest" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-surface-container-highest rounded w-3/4" />
                  <div className="h-3 bg-surface-container-highest rounded w-1/2" />
                </div>
              </div>
              <div className="mt-auto pt-4 border-t border-outline-variant">
                <div className="h-3 bg-surface-container-highest rounded w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleCourses.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-4xl mb-4">📝</div>
          <h3 className="text-headline-xl-mobile font-semibold text-on-surface mb-2">
            No Matching Notes Found
          </h3>
          <p className="text-on-surface-variant">
            Try clearing your search query or changing filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleCourses.map(course => {
            const courseNotes = sortedCourseNotes[course] || [];
            const colors = TOPIC_COLORS[course] || 'from-gray-500/20 to-gray-600/20 border-gray-500/30';
            const icon = TOPIC_ICONS[course] || '📖';
            const unreadCount = unreadCourseCounts[course] || 0;

            return (
              <button
                key={course}
                onClick={() => selectCourse(course)}
                className="text-left w-full"
              >
                <div className="card p-5 sm:p-6 flex flex-col h-full min-h-[150px] cursor-pointer hover:border-primary-fixed-dim transition-all duration-300 group">
                  <div className="flex flex-wrap gap-2 mb-4">
                    <div
                      className={`w-8 h-8 rounded-lg bg-gradient-to-br ${colors} flex items-center justify-center text-base shrink-0 group-hover:scale-105 transition-transform`}
                    >
                      {icon}
                    </div>
                    {unreadCount > 0 && (
                      <span className="badge bg-primary-container text-on-primary-container text-label-xs font-bold">
                        {unreadCount} new
                      </span>
                    )}
                  </div>

                  <span className="block text-body-base font-bold text-on-surface mb-2 group-hover:text-primary transition-colors line-clamp-2">
                    {course}
                  </span>

                  {courseNotes.length === 0 && (
                    <span className="block text-label-sm text-on-surface-variant flex-1 italic">
                      No chapters yet
                    </span>
                  )}

                  <div className="mt-auto pt-4 border-t border-outline-variant flex items-center justify-between text-label-sm font-bold tracking-wider text-on-surface-variant">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      {courseNotes.length} chapter{courseNotes.length !== 1 ? 's' : ''}
                    </span>
                    <span className="text-primary group-hover:translate-x-1 transition-transform flex items-center gap-0.5 text-label-sm">
                      Open
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function NotesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NotesContent />
    </Suspense>
  );
}
