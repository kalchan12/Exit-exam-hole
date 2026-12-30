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
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  HelpCircle,
  Play,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';

type ActiveTab = 'overview' | 'summary' | 'questions';
type TypeFilter = 'all' | 'mcq' | 'true_false' | 'define';

interface ChapterConfig {
  chapterNum: number;
  numLabel: string;
  label: string;
  title: string;
  examSource: string;
  noteId: string;
  highYield?: boolean;
  summaryHint: string;
}

const CHAPTERS: ChapterConfig[] = [
  {
    chapterNum: 1,
    numLabel: '01',
    label: 'Chapter 1',
    title: 'Microcomputers & Microprocessors',
    examSource: 'Microcomputer Ch. 1',
    noteId: 'micro_note_ch1',
    highYield: true,
    summaryHint: 'µP vs. µC vs. microcomputer, generations, Intel evolution, Moore’s Law, CMOS & CISC/RISC.',
  },
  {
    chapterNum: 2,
    numLabel: '02',
    label: 'Chapter 2',
    title: '8086 Architecture, Pins & Buses',
    examSource: 'Microcomputer Ch. 2',
    noteId: 'micro_note_ch2',
    highYield: true,
    summaryHint: 'BIU/EU pipelining, 14 registers, flags, segmentation, pins, memory banks & bus cycles.',
  },
  {
    chapterNum: 3,
    numLabel: '03',
    label: 'Chapter 3',
    title: '8086 Assembly Programming',
    examSource: 'Microcomputer Ch. 3',
    noteId: 'micro_note_ch3',
    highYield: true,
    summaryHint: '8 data addressing modes, 4 control transfers, 6 instruction groups & traced code.',
  },
  {
    chapterNum: 4,
    numLabel: '04',
    label: 'Chapter 4',
    title: 'Directives, Procedures & Interrupts',
    examSource: 'Microcomputer Ch. 4',
    noteId: 'micro_note_ch4',
    summaryHint: 'DB/DW/EQU/ASSUME/OFFSET/PTR/DUP, loops, procedures vs. macros & 256-entry IVT.',
  },
  {
    chapterNum: 5,
    numLabel: '05',
    label: 'Chapter 5',
    title: 'Interfacing Fundamentals',
    examSource: 'Microcomputer Ch. 5',
    noteId: 'micro_note_ch5',
    summaryHint: 'Physical vs. software interfaces, serial vs. parallel, sync/async, interrupts & DMA.',
  },
  {
    chapterNum: 6,
    numLabel: '06',
    label: 'Chapter 6',
    title: 'Memory Devices & Interfacing',
    examSource: 'Microcomputer Ch. 6',
    noteId: 'micro_note_ch6',
    summaryHint: 'SRAM/DRAM/ROM/EPROM/EEPROM/Flash/NVRAM, decoding lines, 74LS138 & EPROM/RAM map.',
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

  const sortedNotes = useMemo(
    () => [...notes].sort((a, b) => a.title.localeCompare(b.title)),
    [notes],
  );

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
    <div className="space-y-8 py-2 max-w-6xl mx-auto">
      {/* Header Surface */}
      <header className="relative overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 shadow-ambient">
        <div className="h-1 w-full bg-gradient-to-r from-primary via-primary/70 to-secondary" />
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5 text-primary">
                  <Cpu className="w-3.5 h-3.5" /> CSEg 4207
                </span>
                <span className="text-outline">•</span>
                <span>Course Exam Prep</span>
                <span className="text-outline">•</span>
                <span>80% Chapters 1–3</span>
              </div>
              <h1 className="text-headline-3xl sm:text-[38px] font-extrabold text-on-surface tracking-tight leading-[1.1]">
                Microcomputer &amp; Interfacing
              </h1>
              <p className="text-body-base text-on-surface-variant leading-relaxed">
                Focused exam simulations with pause, resume, abort, and interruption recovery — paired with full answer explanations and expanded Markdown study notes.
              </p>
            </div>

            {/* Clean inline hairline stat strip */}
            <div className="flex items-center gap-6 sm:gap-8 shrink-0 pt-2 lg:pt-0 lg:pb-1">
              <div>
                <div className="text-[26px] font-extrabold text-on-surface leading-none tabular-nums">
                  {completedNoteCount}
                  <span className="text-body-base font-medium text-on-surface-variant">
                    /{sortedNotes.length || 7}
                  </span>
                </div>
                <div className="text-label-xs text-on-surface-variant mt-1.5">Notes read</div>
              </div>
              <div className="w-px h-9 bg-outline-variant/80" />
              <div>
                <div className="text-[26px] font-extrabold text-on-surface leading-none tabular-nums">
                  {questions.length}
                </div>
                <div className="text-label-xs text-on-surface-variant mt-1.5">Questions</div>
              </div>
              <div className="w-px h-9 bg-outline-variant/80" />
              <div>
                <div className="text-[26px] font-extrabold text-primary leading-none tabular-nums">
                  {savedEntries.length}
                </div>
                <div className="text-label-xs text-on-surface-variant mt-1.5">In progress</div>
              </div>
            </div>
          </div>

          {/* Sleek underline tab bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant/70 pt-4">
            <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto scrollbar-hide" aria-label="Microcomputer sections">
              {(
                [
                  { id: 'overview', label: 'Chapters & Exams', icon: GraduationCap },
                  { id: 'summary', label: `Study Notes (${sortedNotes.length})`, icon: BookOpen },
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
                    className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-label-sm font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'text-primary bg-primary/[0.08]'
                        : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <Link
              href="/questions?track=microcomputer"
              className="inline-flex items-center gap-1.5 text-label-sm font-semibold text-on-surface-variant hover:text-primary transition-colors whitespace-nowrap"
            >
              Untimed Practice
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Active / Interrupted Sessions Recovery Strip */}
      {savedEntries.length > 0 && (
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 border-l-4 border-l-secondary p-4 sm:p-5 space-y-3 shadow-ambient">
          <div className="flex items-center gap-2 text-label-xs font-bold uppercase tracking-wider text-secondary">
            <Clock className="w-3.5 h-3.5" />
            Unfinished Exam{savedEntries.length > 1 ? 's' : ''} — Saved Locally
          </div>
          <div className="divide-y divide-outline-variant/60">
            {savedEntries.map(([source, info]) => (
              <div
                key={source}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="text-body-base font-semibold text-on-surface truncate">{source}</div>
                  <div className="text-label-xs text-on-surface-variant tabular-nums mt-0.5">
                    {info.answeredCount}/{info.totalCount ?? '?'} answered
                    {info.timeLeft !== null ? ` · ${formatTimeLeft(info.timeLeft)} remaining` : ''}
                    {info.isPaused ? ' · Paused' : ' · Interrupted'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/exam?exam=${encodeURIComponent(source)}`}
                    className="btn-primary text-label-xs py-2 px-4 inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" /> Resume
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleAbortSession(source)}
                    className="p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition-colors"
                    aria-label={`Abort ${source}`}
                    title={`Abort ${source}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 1: Chapters & Exams */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* Flagship Final Exam Card */}
          <article className="relative overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 shadow-ambient-md transition-all duration-200 hover:border-primary/40">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] items-center">
              <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
                {/* Architectural emblem */}
                <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-primary/[0.08] border border-primary/20 flex flex-col items-center justify-center shrink-0">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                    Final
                  </span>
                  <span className="text-[24px] font-extrabold text-primary leading-none tabular-nums mt-0.5">
                    {finalCounts.total}
                  </span>
                </div>

                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-on-surface-variant">
                    <span className="text-primary">Full Simulation</span>
                    <span className="text-outline">•</span>
                    <span>Chapters 1–6</span>
                    <span className="text-outline">•</span>
                    <span>60 Min Focus Mode</span>
                  </div>
                  <h2 className="text-headline-xl sm:text-[24px] font-bold text-on-surface tracking-tight">
                    Microcomputer Final Exam
                  </h2>
                  <p className="text-label-sm text-on-surface-variant leading-relaxed max-w-xl">
                    {finalSaved
                      ? `In progress — ${finalSaved.answeredCount}/${finalCounts.total} answered${
                          finalSaved.timeLeft !== null ? ` with ${formatTimeLeft(finalSaved.timeLeft)} left` : ''
                        }. Pick up right where you stopped.`
                      : `${finalCounts.tf} True/False · ${finalCounts.mcq} Multiple Choice · ${finalCounts.define} Define. Auto-grades objective items and reveals the complete answer key with explanations once finished.`}
                  </p>
                </div>
              </div>

              <div className="px-6 pb-6 lg:py-8 lg:pr-8 lg:pl-4 flex flex-wrap lg:flex-col items-center lg:items-stretch gap-2.5 lg:min-w-[200px]">
                <Link
                  href={`/exam?exam=${encodeURIComponent(FINAL_EXAM_SOURCE)}`}
                  className="btn-primary text-label-sm py-3 px-5 inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  {finalSaved ? 'Resume Final' : 'Start Final Exam'}
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openBankForSource(FINAL_EXAM_SOURCE)}
                    className="flex-1 py-2 px-3 rounded-lg border border-outline-variant text-label-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors whitespace-nowrap"
                  >
                    Preview Qs
                  </button>
                  {finalSaved && (
                    <button
                      type="button"
                      onClick={() => handleAbortSession(FINAL_EXAM_SOURCE)}
                      className="py-2 px-3 rounded-lg border border-error/30 text-error hover:bg-error/10 transition-colors text-label-xs font-semibold"
                    >
                      Abort
                    </button>
                  )}
                </div>
              </div>
            </div>
          </article>

          {/* Chapter Quizzes Section */}
          <div className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-headline-xl-mobile font-bold text-on-surface tracking-tight">
                  Chapter Practice Exams
                </h2>
                <p className="text-label-sm text-on-surface-variant mt-0.5">
                  Each chapter includes a 35-minute focus quiz, expanded summary note, and explained answer key.
                </p>
              </div>
            </div>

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
                    className="group relative flex flex-col overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 shadow-ambient transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-ambient-md"
                  >
                    {/* Subtle top accent stripe distinguishing high-yield core chapters */}
                    <div
                      className={`h-[3px] w-full ${
                        ch.highYield ? 'bg-primary' : 'bg-outline-variant/70'
                      }`}
                    />

                    <div className="p-6 flex flex-col flex-1 gap-4">
                      {/* Header row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-on-surface-variant">
                            <span>{ch.label}</span>
                            {ch.highYield && (
                              <span className="inline-flex items-center gap-1 text-primary">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                High-Yield
                              </span>
                            )}
                          </div>
                          {isRead && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Summary read
                            </span>
                          )}
                        </div>
                        <span
                          className="text-[32px] font-extrabold leading-none tracking-tight text-on-surface/[0.08] group-hover:text-primary/[0.18] transition-colors select-none tabular-nums"
                          aria-hidden="true"
                        >
                          {ch.numLabel}
                        </span>
                      </div>

                      {/* Title & description */}
                      <div className="space-y-1.5 flex-1">
                        <h3 className="text-[18px] font-bold text-on-surface leading-snug tracking-tight group-hover:text-primary transition-colors">
                          {ch.title}
                        </h3>
                        <p className="text-label-sm text-on-surface-variant leading-relaxed line-clamp-2">
                          {ch.summaryHint}
                        </p>
                      </div>

                      {/* Saved progress inline bar if in progress */}
                      {saved && (
                        <div className="rounded-xl bg-secondary/[0.08] border border-secondary/25 px-3 py-2 flex items-center justify-between gap-2 text-label-xs">
                          <span className="font-semibold text-secondary tabular-nums">
                            {saved.answeredCount}/{counts.total} saved
                            {saved.timeLeft !== null ? ` · ${formatTimeLeft(saved.timeLeft)}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAbortSession(ch.examSource)}
                            className="font-semibold text-error hover:underline"
                          >
                            Abort
                          </button>
                        </div>
                      )}

                      {/* Meta line */}
                      <div className="flex items-center justify-between text-label-xs text-on-surface-variant pt-1">
                        <span className="tabular-nums">
                          {counts.mcq} MCQ · {counts.define} Define
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" /> 35 min
                        </span>
                      </div>

                      {/* Balanced footer actions */}
                      <div className="pt-4 border-t border-outline-variant/60 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <Link
                            href={`/notes/view?id=${encodeURIComponent(ch.noteId)}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-label-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                          >
                            <BookOpen className="w-3.5 h-3.5" /> Note
                          </Link>
                          <button
                            type="button"
                            onClick={() => openBankForSource(ch.examSource)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-label-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" /> Bank
                          </button>
                        </div>

                        <Link
                          href={`/exam?exam=${encodeURIComponent(ch.examSource)}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-label-xs font-semibold hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap shadow-sm"
                        >
                          <Play className="w-3 h-3" />
                          {saved ? 'Resume' : 'Start Exam'}
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Quick Review Cheat Sheet Strip */}
          {quickReviewNote && (
            <Link
              href={`/notes/view?id=${encodeURIComponent(quickReviewNote.id)}`}
              className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 p-6 shadow-ambient transition-all duration-200 hover:border-primary/40 hover:shadow-ambient-md"
            >
              <div className="flex items-start sm:items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-primary/[0.08] text-primary flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
                    Last-Day Revision
                  </div>
                  <h3 className="text-body-lg font-bold text-on-surface group-hover:text-primary transition-colors">
                    Quick Review Cheat Sheet — All 6 Chapters
                  </h3>
                  <p className="text-label-sm text-on-surface-variant">
                    One-page revision of formulas, pin tables, flags, addressing shortcuts &amp; commonly confused pairs.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-label-sm font-semibold text-primary shrink-0">
                Open Sheet
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          )}
        </div>
      )}

      {/* TAB 2: Expanded Study Notes */}
      {activeTab === 'summary' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 border-l-4 border-l-primary px-5 py-3.5 text-label-sm text-on-surface-variant">
            Converted from <strong className="text-on-surface">Summary.pdf</strong> and expanded into structured Markdown notes with bit-by-bit flag walkthroughs, ASCII diagrams, decoding math, and verified slide-error corrections.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {sortedNotes.map((note, idx) => {
              const isRead = Boolean(completedNotes[note.id]);
              return (
                <Link
                  key={note.id}
                  href={`/notes/view?id=${encodeURIComponent(note.id)}`}
                  className="group flex flex-col rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 p-6 shadow-ambient transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-ambient-md gap-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-primary/[0.08] text-primary font-extrabold text-sm flex items-center justify-center shrink-0 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </div>
                      <h3 className="text-[17px] font-bold text-on-surface leading-snug group-hover:text-primary transition-colors">
                        {note.title.replace(/^Chapter\s+\d+:\s*/i, '')}
                      </h3>
                    </div>
                    {isRead && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary shrink-0 pt-1">
                        <CheckCircle2 className="w-4 h-4" />
                      </span>
                    )}
                  </div>

                  {note.summary && (
                    <p className="text-label-sm text-on-surface-variant leading-relaxed">
                      {note.summary}
                    </p>
                  )}

                  {note.key_points && note.key_points.length > 0 && (
                    <ul className="space-y-1.5 text-label-xs text-on-surface-variant list-disc pl-4 flex-1">
                      {note.key_points.slice(0, 3).map((kp, i) => (
                        <li key={i} className="leading-relaxed">
                          {kp}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="pt-3 border-t border-outline-variant/60 flex items-center justify-between text-label-xs font-semibold">
                    <span className="text-on-surface-variant">
                      {isRead ? 'Completed' : 'Markdown study note'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-primary">
                      Read Note <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Filterable Question Bank */}
      {activeTab === 'questions' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_auto] gap-3 items-end shadow-ambient">
            <div>
              <label className="label-text" htmlFor="micro-chapter-filter">
                Chapter / Exam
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
                Type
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
                <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="micro-search"
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search questions or terms..."
                  className="input-field text-label-sm pl-10"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setExpandedAllAnswers(prev => !prev)}
              className="h-[42px] px-4 rounded-lg border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container-high transition-colors text-label-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              {expandedAllAnswers ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" /> Hide Keys
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" /> Reveal All
                </>
              )}
            </button>
          </div>

          <div className="text-label-xs text-on-surface-variant px-1">
            Showing <strong className="text-on-surface tabular-nums">{filteredQuestions.length}</strong>{' '}
            question{filteredQuestions.length !== 1 ? 's' : ''}
          </div>

          <div className="space-y-4">
            {filteredQuestions.map((q, idx) => {
              const isOpen = expandedAllAnswers || revealedIds.has(q.id);
              const isDef = q.type === 'define' || q.options.length === 0;
              const typeBadge = isDef ? 'Define' : q.type === 'true_false' ? 'True / False' : 'MCQ';

              return (
                <article
                  key={q.id}
                  className="rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 p-5 sm:p-6 space-y-4 shadow-ambient"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                      <span className="text-primary tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-outline">•</span>
                      <span>{q.source.replace('Microcomputer ', '')}</span>
                      {q.chapter && q.source === FINAL_EXAM_SOURCE && (
                        <>
                          <span className="text-outline">•</span>
                          <span>{q.chapter}</span>
                        </>
                      )}
                      <span className="text-outline">•</span>
                      <span>{typeBadge}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleReveal(q.id)}
                      className="inline-flex items-center gap-1 text-label-xs font-semibold text-primary hover:underline"
                    >
                      {isOpen ? (
                        <>
                          Hide <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Answer &amp; Explanation <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-body-base font-semibold text-on-surface leading-relaxed prose prose-sm max-w-none prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary">
                    <SafeMarkdown content={q.question} />
                  </div>

                  {!isDef && q.options.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-label-sm">
                      {q.options.map((opt, i) => {
                        const isRight = isOpen && opt === q.answer;
                        return (
                          <li
                            key={i}
                            className={`px-3.5 py-2.5 rounded-xl border transition-colors ${
                              isRight
                                ? 'bg-secondary/[0.08] border-secondary/40 text-on-surface font-semibold'
                                : 'bg-surface-container-low/70 dark:bg-surface-container/60 border-outline-variant/60 text-on-surface-variant'
                            }`}
                          >
                            {opt}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {isOpen && (
                    <div className="pt-3 border-t border-outline-variant/60 animate-in fade-in">
                      <div className="border-l-2 border-primary pl-4 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                            {isDef ? 'Model Definition & Explanation' : 'Answer Key & Explanation'}
                          </span>
                          {!isDef && (
                            <span className="text-label-xs font-semibold text-secondary">
                              — {q.answer}
                            </span>
                          )}
                        </div>
                        <div className="text-label-sm text-on-surface-variant leading-relaxed prose prose-sm max-w-none prose-p:text-on-surface-variant prose-strong:text-on-surface prose-code:text-secondary">
                          <SafeMarkdown content={q.explanation} />
                        </div>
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
