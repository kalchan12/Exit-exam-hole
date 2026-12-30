'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import { useMounted } from '@/hooks/useMounted';
import {
  getMicrocomputerQuestions,
  getNotes,
  MICROCOMPUTER_COURSE_NAME,
  MICROCOMPUTER_EXAM_SOURCES,
  type Note,
  type Question,
} from '@/lib/dataLoader';
import {
  clearExamSession,
  readSavedExamSummaries,
  type SavedSessionSummary,
} from '@/lib/examSession';
import { getProgress, PROGRESS_UPDATED_EVENT } from '@/lib/progressManager';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import SafeMarkdown from '@/components/ui/SafeMarkdown';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  Filter,
  GraduationCap,
  HelpCircle,
  PenLine,
  Play,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';

type ActiveTab = 'overview' | 'summary' | 'questions';
type TypeFilter = 'all' | 'mcq' | 'true_false' | 'define';

interface ChapterConfig {
  chapterNum: number;
  label: string;
  title: string;
  examSource: string;
  noteId: string;
  weightTag?: string;
  summaryHint: string;
}

const CHAPTERS: ChapterConfig[] = [
  {
    chapterNum: 1,
    label: 'Chapter 1',
    title: 'Introduction to Microcomputers & Microprocessors',
    examSource: 'Microcomputer Ch. 1',
    noteId: 'micro_note_ch1',
    weightTag: 'Core (~80% group)',
    summaryHint: 'µP vs. µC vs. microcomputer, generations, Intel timeline, Moore’s Law, CMOS, CISC vs. RISC.',
  },
  {
    chapterNum: 2,
    label: 'Chapter 2',
    title: '8086 Architecture, Pins & Bus Operation',
    examSource: 'Microcomputer Ch. 2',
    noteId: 'micro_note_ch2',
    weightTag: 'Core (~80% group)',
    summaryHint: 'BIU/EU pipelining, 14 registers, flags, segmentation, pins/signals, banks, bus cycles.',
  },
  {
    chapterNum: 3,
    label: 'Chapter 3',
    title: '8086 Assembly Language Programming',
    examSource: 'Microcomputer Ch. 3',
    noteId: 'micro_note_ch3',
    weightTag: 'Core (~80% group)',
    summaryHint: '8 data addressing modes, 4 control transfer modes, 6 instruction groups, traced code.',
  },
  {
    chapterNum: 4,
    label: 'Chapter 4',
    title: 'Directives, Procedures, Macros & Interrupts',
    examSource: 'Microcomputer Ch. 4',
    noteId: 'micro_note_ch4',
    summaryHint: 'DB/DW/EQU/ASSUME/OFFSET/PTR/DUP, loops, procedures vs. macros, 256-entry IVT.',
  },
  {
    chapterNum: 5,
    label: 'Chapter 5',
    title: 'Interfacing Fundamentals',
    examSource: 'Microcomputer Ch. 5',
    noteId: 'micro_note_ch5',
    summaryHint: 'Physical vs. software interfaces, serial vs. parallel, sync vs. async, interrupts & DMA.',
  },
  {
    chapterNum: 6,
    label: 'Chapter 6',
    title: 'Memory Devices & Interfacing',
    examSource: 'Microcomputer Ch. 6',
    noteId: 'micro_note_ch6',
    summaryHint: 'SRAM/DRAM/ROM/EPROM/EEPROM/Flash/NVRAM, decoding lines, 74LS138, EPROM + RAM map.',
  },
];

const QUICK_REVIEW_NOTE_ID = 'micro_note_quick_review';
const FINAL_EXAM_SOURCE = 'Microcomputer Final Exam';

function formatTimeLeft(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function MicrocomputerPage() {
  const mounted = useMounted();
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [completedNotes, setCompletedNotes] = useState<Record<string, boolean>>({});
  const [savedSessions, setSavedSessions] = useState<Record<string, SavedSessionSummary>>({});

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [expandedAllAnswers, setExpandedAllAnswers] = useState(false);

  const refreshSaved = useCallback(() => {
    setSavedSessions(readSavedExamSummaries([...MICROCOMPUTER_EXAM_SOURCES]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMicrocomputerQuestions(), getNotes()]).then(([qs, allNotes]) => {
      if (cancelled) return;
      setQuestions(qs);
      setNotes(
        allNotes.filter(
          n => n.course === MICROCOMPUTER_COURSE_NAME || n.topic === MICROCOMPUTER_COURSE_NAME,
        ),
      );
      setCompletedNotes(getProgress().completedNotes || {});
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    refreshSaved();
    const syncProgress = () => {
      setCompletedNotes(getProgress().completedNotes || {});
      refreshSaved();
    };
    window.addEventListener(PROGRESS_UPDATED_EVENT, syncProgress);
    return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, syncProgress);
  }, [mounted, refreshSaved]);

  const handleAbortSession = (examSource: string) => {
    if (!confirm(`Abort and discard your saved progress for "${examSource}"?`)) return;
    clearExamSession(examSource);
    refreshSaved();
  };

  const countBySource = useMemo(() => {
    const map = new Map<string, { total: number; mcq: number; tf: number; define: number }>();
    for (const q of questions) {
      const curr = map.get(q.source) || { total: 0, mcq: 0, tf: 0, define: 0 };
      curr.total++;
      if (q.type === 'true_false') curr.tf++;
      else if (q.type === 'define') curr.define++;
      else curr.mcq++;
      map.set(q.source, curr);
    }
    return map;
  }, [questions]);

  const savedEntries = useMemo(
    () =>
      Object.entries(savedSessions).sort(([, a], [, b]) => (b.savedAt ?? 0) - (a.savedAt ?? 0)),
    [savedSessions],
  );

  const sortedNotes = useMemo(() => {
    return [...notes].sort((a, b) => a.title.localeCompare(b.title));
  }, [notes]);

  const completedNoteCount = useMemo(
    () => sortedNotes.filter(n => completedNotes[n.id]).length,
    [sortedNotes, completedNotes],
  );

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return questions.filter(q => {
      if (chapterFilter !== 'all') {
        if (chapterFilter === FINAL_EXAM_SOURCE) {
          if (q.source !== FINAL_EXAM_SOURCE) return false;
        } else if (q.source !== chapterFilter && q.chapter !== chapterFilter) {
          return false;
        }
      }
      if (typeFilter !== 'all' && q.type !== typeFilter) return false;
      if (query) {
        const hay = `${q.question} ${q.answer} ${q.explanation} ${q.chapter || ''} ${q.options.join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [questions, chapterFilter, typeFilter, searchQuery]);

  const toggleReveal = (id: string) => {
    setRevealedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openBankForSource = (source: string) => {
    setChapterFilter(source);
    setActiveTab('questions');
  };

  if (!mounted || loading) return <PageSkeleton />;

  const finalCounts = countBySource.get(FINAL_EXAM_SOURCE) || {
    total: 50,
    mcq: 30,
    tf: 10,
    define: 10,
  };
  const finalSaved = savedSessions[FINAL_EXAM_SOURCE];
  const quickReviewNote = sortedNotes.find(n => n.id === QUICK_REVIEW_NOTE_ID);

  return (
    <div className="space-y-6 py-4 max-w-6xl mx-auto">
      {/* Hero Header */}
      <section className="card p-6 sm:p-8 border border-primary/20 bg-gradient-to-br from-primary-container/25 via-surface-container-lowest to-surface-container-low space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-label-xs font-bold">
                <Cpu className="w-3.5 h-3.5" /> CSEg 4207 · Course Exam Prep
              </span>
              <span className="px-2.5 py-1 rounded-full bg-tertiary-container text-on-tertiary-container text-label-xs font-bold">
                Not an Exit Exam
              </span>
              <span className="px-2.5 py-1 rounded-full bg-secondary-fixed-dim/30 text-secondary border border-secondary/30 text-label-xs font-bold">
                ~80% Focus: Chapters 1–3
              </span>
            </div>
            <h1 className="text-headline-2xl font-bold text-on-surface tracking-tight">
              Microcomputer &amp; <span className="text-gradient">Interfacing</span>
            </h1>
            <p className="text-body-base text-on-surface-variant">
              Everything you need to prepare for the course exam in one place: expanded chapter summaries,
              focused timed chapter quizzes, the 50-question Final Exam simulator (with pause, resume,
              abort &amp; interruption recovery), and full answer keys with detailed explanations.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0 min-w-[260px]">
            <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant text-center">
              <div className="text-headline-xl-mobile font-bold text-primary tabular-nums">
                {completedNoteCount}/{sortedNotes.length || 7}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">Notes Read</div>
            </div>
            <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant text-center">
              <div className="text-headline-xl-mobile font-bold text-on-surface tabular-nums">
                {questions.length}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">Questions</div>
            </div>
            <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant text-center">
              <div className="text-headline-xl-mobile font-bold text-secondary tabular-nums">
                {savedEntries.length}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">In Progress</div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-outline-variant/60">
          {(
            [
              { id: 'overview', label: 'Chapters & Exams', icon: GraduationCap },
              { id: 'summary', label: `Expanded Summary (${sortedNotes.length})`, icon: BookOpen },
              { id: 'questions', label: `Question Bank (${questions.length})`, icon: HelpCircle },
            ] as const
          ).map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-label-sm font-bold border transition-all ${
                  active
                    ? 'bg-primary text-on-primary border-primary shadow-sm'
                    : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:text-on-surface hover:bg-surface-container'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
          <Link
            href="/questions?track=microcomputer"
            className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl text-label-sm font-semibold border border-outline-variant text-on-surface hover:bg-surface-container transition-colors"
          >
            <Sparkles className="w-4 h-4 text-primary" />
            Untimed Practice Trainer
          </Link>
        </div>
      </section>

      {/* Active / Interrupted Exam Recovery Banner */}
      {savedEntries.length > 0 && (
        <section className="card p-4 sm:p-5 border border-secondary/35 bg-secondary-fixed-dim/15 space-y-3">
          <div className="flex items-center gap-2 text-label-sm font-bold text-secondary">
            <Clock className="w-4 h-4" />
            Unfinished Exam Session{savedEntries.length > 1 ? 's' : ''} — Resume or Abort
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedEntries.map(([source, info]) => (
              <div
                key={source}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant"
              >
                <div className="min-w-0">
                  <div className="text-label-sm font-bold text-on-surface truncate">{source}</div>
                  <div className="text-label-xs text-on-surface-variant tabular-nums">
                    {info.answeredCount}/{info.totalCount ?? '?'} answered
                    {info.timeLeft !== null ? ` · ${formatTimeLeft(info.timeLeft)} left` : ''}
                    {info.isPaused ? ' · Paused' : ' · Interrupted'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/exam?exam=${encodeURIComponent(source)}`}
                    className="btn-primary text-label-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" /> Resume
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleAbortSession(source)}
                    className="p-1.5 rounded-lg border border-error/30 bg-error-container/20 text-error hover:bg-error-container/40 transition-colors"
                    aria-label={`Abort ${source}`}
                    title={`Abort ${source}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 1: Chapters & Exams */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Featured Final Exam Card */}
          <article className="card p-6 sm:p-7 border border-primary/30 bg-surface-container-lowest flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold">
                  Full Simulation
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-medium">
                  {finalCounts.tf} True/False · {finalCounts.mcq} MCQ · {finalCounts.define} Define
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-medium">
                  60 min · Full Focus Mode
                </span>
              </div>
              <h2 className="text-headline-xl-mobile font-bold text-on-surface">
                Microcomputer Final Exam (Chapters 1–6)
              </h2>
              <p className="text-label-sm text-on-surface-variant max-w-2xl">
                {finalSaved
                  ? `Saved progress: ${finalSaved.answeredCount}/${finalCounts.total} answered${
                      finalSaved.timeLeft !== null ? ` · ${formatTimeLeft(finalSaved.timeLeft)} remaining` : ''
                    }. Continue right where you left off or abort to restart.`
                  : 'Complete 50-question simulation (80% from Chapters 1–4). Includes auto-grading for T/F & MCQ, written text inputs for Define questions, pause/resume/abort, and full answer keys + explanations after submission.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href={`/exam?exam=${encodeURIComponent(FINAL_EXAM_SOURCE)}`}
                className="btn-primary inline-flex items-center gap-2"
              >
                <Play className="w-4 h-4" />
                {finalSaved ? 'Resume Final Exam' : 'Start Final Exam'}
              </Link>
              {finalSaved && (
                <button
                  type="button"
                  onClick={() => handleAbortSession(FINAL_EXAM_SOURCE)}
                  className="py-2.5 px-3.5 rounded-lg border border-error/30 bg-error-container/20 text-error hover:bg-error-container/40 transition-colors text-label-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" /> Abort
                </button>
              )}
              <button
                type="button"
                onClick={() => openBankForSource(FINAL_EXAM_SOURCE)}
                className="btn-secondary text-label-sm"
              >
                View Questions
              </button>
            </div>
          </article>

          {/* Chapters 1–6 Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {CHAPTERS.map(ch => {
              const counts = countBySource.get(ch.examSource) || {
                total: 30,
                mcq: 20,
                tf: 0,
                define: 10,
              };
              const isRead = Boolean(completedNotes[ch.noteId]);
              const saved = savedSessions[ch.examSource];

              return (
                <article
                  key={ch.chapterNum}
                  className="card p-5 flex flex-col gap-4 border border-outline-variant hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-bold">
                        {ch.label}
                      </span>
                      {ch.weightTag && (
                        <span className="px-2 py-0.5 rounded-full bg-secondary-fixed-dim/30 text-secondary text-[10px] font-bold">
                          {ch.weightTag}
                        </span>
                      )}
                    </div>
                    {isRead && (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-secondary shrink-0"
                        title="Summary completed"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Read
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 flex-1">
                    <h3 className="text-body-lg font-bold text-on-surface leading-snug">
                      {ch.title}
                    </h3>
                    <p className="text-label-sm text-on-surface-variant">{ch.summaryHint}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-label-xs text-on-surface-variant">
                    <span>{counts.mcq} MCQ</span>
                    <span>·</span>
                    <span>{counts.define} Define</span>
                    <span>·</span>
                    <span>35 min Focus</span>
                  </div>

                  {saved && (
                    <div className="p-2.5 rounded-lg bg-secondary-fixed-dim/15 border border-secondary/30 text-label-xs text-secondary font-semibold flex items-center justify-between gap-2">
                      <span className="tabular-nums">
                        {saved.answeredCount}/{counts.total} saved
                        {saved.timeLeft !== null ? ` · ${formatTimeLeft(saved.timeLeft)}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAbortSession(ch.examSource)}
                        className="text-error hover:underline font-bold"
                      >
                        Abort
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col gap-2 pt-1">
                    <Link
                      href={`/exam?exam=${encodeURIComponent(ch.examSource)}`}
                      className="btn-primary w-full text-label-xs py-2.5 inline-flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {saved ? 'Resume Chapter Exam' : 'Take Chapter Exam'}
                    </Link>
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={`/notes/view?id=${encodeURIComponent(ch.noteId)}`}
                        className="btn-secondary text-label-xs py-2 inline-flex items-center justify-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5" /> Summary
                      </Link>
                      <button
                        type="button"
                        onClick={() => openBankForSource(ch.examSource)}
                        className="btn-secondary text-label-xs py-2 inline-flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" /> Questions
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Quick Review Cheat Sheet Banner */}
          {quickReviewNote && (
            <Link
              href={`/notes/view?id=${encodeURIComponent(quickReviewNote.id)}`}
              className="card-hover p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-tertiary/30 bg-tertiary-container/20"
            >
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-label-xs font-bold text-on-tertiary-container">
                  <Sparkles className="w-3.5 h-3.5" /> Last-Day Revision
                </div>
                <h3 className="text-body-lg font-bold text-on-surface">
                  {quickReviewNote.title}
                </h3>
                <p className="text-label-sm text-on-surface-variant">{quickReviewNote.summary}</p>
              </div>
              <span className="btn-secondary text-label-xs shrink-0 inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> Open Cheat Sheet
              </span>
            </Link>
          )}
        </div>
      )}

      {/* TAB 2: Expanded Summary Notes */}
      {activeTab === 'summary' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-primary-container/20 border border-primary/20 text-label-sm text-on-surface-variant">
            Converted from <strong className="text-on-surface">Summary.pdf</strong> and expanded into structured Markdown notes with bit-by-bit flag examples, ASCII architecture diagrams, decoding math, and verified slide-error corrections.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedNotes.map(note => {
              const isRead = Boolean(completedNotes[note.id]);
              return (
                <article
                  key={note.id}
                  className="card p-5 flex flex-col gap-3 border border-outline-variant hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-body-lg font-bold text-on-surface leading-snug">
                      {note.title}
                    </h3>
                    {isRead && (
                      <span className="badge-easy shrink-0">Read</span>
                    )}
                  </div>
                  {note.summary && (
                    <p className="text-label-sm text-on-surface-variant">{note.summary}</p>
                  )}
                  {note.key_points && note.key_points.length > 0 && (
                    <ul className="space-y-1 text-label-xs text-on-surface-variant list-disc pl-4 flex-1">
                      {note.key_points.slice(0, 3).map((kp, i) => (
                        <li key={i}>{kp}</li>
                      ))}
                    </ul>
                  )}
                  <Link
                    href={`/notes/view?id=${encodeURIComponent(note.id)}`}
                    className="btn-primary text-label-xs py-2 mt-1 inline-flex items-center justify-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {isRead ? 'Re-read Chapter Note' : 'Read Expanded Note'}
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Filterable Question Bank with Explanations */}
      {activeTab === 'questions' && (
        <div className="space-y-5">
          <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label className="label-text flex items-center gap-1.5" htmlFor="micro-chapter-filter">
                <Filter className="w-3.5 h-3.5" /> Chapter / Exam
              </label>
              <select
                id="micro-chapter-filter"
                value={chapterFilter}
                onChange={e => setChapterFilter(e.target.value)}
                className="input-field text-label-sm"
              >
                <option value="all">All ({questions.length})</option>
                {CHAPTERS.map(ch => (
                  <option key={ch.examSource} value={ch.examSource}>
                    {ch.label} Quiz (30)
                  </option>
                ))}
                <option value={FINAL_EXAM_SOURCE}>Final Exam (50)</option>
              </select>
            </div>

            <div>
              <label className="label-text" htmlFor="micro-type-filter">
                Question Type
              </label>
              <select
                id="micro-type-filter"
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value as TypeFilter)}
                className="input-field text-label-sm"
              >
                <option value="all">All Types</option>
                <option value="mcq">Multiple Choice (150)</option>
                <option value="true_false">True / False (10)</option>
                <option value="define">Define / Written (70)</option>
              </select>
            </div>

            <div>
              <label className="label-text" htmlFor="micro-search">
                Search
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="micro-search"
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search questions or terms..."
                  className="input-field text-label-sm pl-9"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setExpandedAllAnswers(prev => !prev)}
              className="btn-secondary text-label-xs py-2.5 inline-flex items-center justify-center gap-1.5"
            >
              {expandedAllAnswers ? (
                <>
                  <EyeOff className="w-4 h-4" /> Hide All Keys
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" /> Show All Keys
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-label-xs text-on-surface-variant">
            <span>
              Showing <strong className="text-on-surface">{filteredQuestions.length}</strong> question
              {filteredQuestions.length !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="space-y-4">
            {filteredQuestions.map((q, idx) => {
              const isOpen = expandedAllAnswers || revealedIds.has(q.id);
              const isDef = q.type === 'define' || q.options.length === 0;
              const typeBadge = isDef
                ? 'Define'
                : q.type === 'true_false'
                  ? 'True / False'
                  : 'MCQ';

              return (
                <article
                  key={q.id}
                  className="card p-5 space-y-3 border border-outline-variant"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container text-label-xs font-bold tabular-nums">
                        #{idx + 1}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-label-xs font-medium">
                        {q.source}
                      </span>
                      {q.chapter && q.source === FINAL_EXAM_SOURCE && (
                        <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px]">
                          {q.chapter}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-tertiary-container/50 text-on-tertiary-container text-[11px] font-bold inline-flex items-center gap-1">
                        {isDef && <PenLine className="w-3 h-3" />}
                        {typeBadge}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleReveal(q.id)}
                      className="inline-flex items-center gap-1.5 text-label-xs font-bold text-primary hover:underline"
                    >
                      {isOpen ? (
                        <>
                          Hide Answer <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Show Answer &amp; Explanation <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-body-base font-medium text-on-surface prose prose-sm max-w-none prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary">
                    <SafeMarkdown content={q.question} />
                  </div>

                  {!isDef && q.options.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-label-sm">
                      {q.options.map((opt, i) => {
                        const isRight = isOpen && opt === q.answer;
                        return (
                          <li
                            key={i}
                            className={`px-3 py-2 rounded-lg border ${
                              isRight
                                ? 'bg-secondary-fixed-dim/20 border-secondary/40 text-on-surface font-semibold'
                                : 'bg-surface-container-low border-outline-variant text-on-surface-variant'
                            }`}
                          >
                            {opt}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {isOpen && (
                    <div className="p-4 rounded-xl bg-primary-container/20 border border-primary/20 space-y-2 animate-in fade-in">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                          {isDef ? 'Model Definition & Explanation' : 'Answer Key & Explanation'}
                        </span>
                        {!isDef && (
                          <span className="px-2.5 py-0.5 rounded-full bg-secondary-fixed-dim/30 border border-secondary/30 text-secondary text-label-xs font-bold">
                            {q.answer}
                          </span>
                        )}
                      </div>
                      <div className="text-label-sm text-on-surface-variant leading-relaxed prose prose-sm max-w-none prose-p:text-on-surface-variant prose-strong:text-primary prose-code:text-secondary">
                        <SafeMarkdown content={q.explanation} />
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
