'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Clock, CheckCircle2, Play, Trash2, ShieldCheck } from 'lucide-react';
import { isMicrocomputerSource } from '@/lib/dataLoader';
import type { SavedSessionSummary } from '@/lib/examSession';

interface ExamDisclaimerModalProps {
  selectedCategory: string | null;
  savedSession?: SavedSessionSummary | null;
  totalQuestions?: number;
  durationSeconds?: number;
  onAccept: () => void;
  onResume?: () => void;
  onDiscard?: () => void;
  onGoBack: () => void;
}

function formatDurationMinutes(seconds?: number): string {
  if (!seconds) return '60 min';
  const mins = Math.round(seconds / 60);
  if (mins >= 60 && mins % 60 === 0) return `${mins / 60} hr`;
  return `${mins} min`;
}

function formatTimeLeft(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function ExamDisclaimerModal({
  selectedCategory,
  savedSession,
  totalQuestions,
  durationSeconds,
  onAccept,
  onResume,
  onDiscard,
  onGoBack,
}: ExamDisclaimerModalProps) {
  const is2017 = selectedCategory === 'Exit Exam 2017' || selectedCategory === 'Archived Exams';
  const isDaily = selectedCategory === 'Daily Challenge';
  const isMicro = isMicrocomputerSource(selectedCategory);
  const isMicroFinal = selectedCategory === 'Microcomputer Final Exam';
  const displayTitle = is2017 ? 'Exit Exam 2017' : selectedCategory;

  const displayDesc = is2017
    ? 'Past Exit Exam 2017 questions curated for realistic exam practice. Review explanations carefully after submission and flag uncertain items to revisit before grading.'
    : isDaily
      ? "Today's curated **5-question Daily Challenge** across Computer Science topics. Complete it to sharpen weak spots and keep your streak alive!"
      : isMicroFinal
        ? '**CSEg 4207 Microcomputer & Interfacing Final Exam Prep** (not an Exit Exam): **10 True/False, 30 Multiple Choice, and 10 Define** questions across Chapters 1–6 (80% from Ch. 1–4). Complete answer keys with full explanations are revealed after submission.'
        : isMicro
          ? `**CSEg 4207 Microcomputer & Interfacing Course Prep** (not an Exit Exam): **20 Multiple Choice and 10 Define** questions for **${selectedCategory}**. Written definitions and full explanations are shown once you submit.`
          : 'Official certification and exit exam questions provided for academic preparation.';

  const hasSavedSession = Boolean(savedSession && (onResume || onAccept));

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="relative overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 shadow-ambient-lg max-w-xl w-full animate-in zoom-in-95 duration-300 flex flex-col items-center text-center">
        <div className="h-1 w-full bg-gradient-to-r from-primary via-primary/70 to-secondary" />
        <div className="p-6 sm:p-10 w-full flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/[0.08] border border-primary/20 flex items-center justify-center text-2xl mb-5">
            {is2017 ? '🎓' : isDaily ? '⚡' : isMicroFinal ? '🧠' : isMicro ? '🔌' : '📝'}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant mb-2">
            {isMicro && <span className="text-primary">CSEg 4207 · Course Prep</span>}
            {hasSavedSession && (
              <>
                {isMicro && <span className="text-outline">•</span>}
                <span className="text-secondary">
                  {savedSession?.isPaused ? 'Paused Session' : 'Interrupted Session Found'}
                </span>
              </>
            )}
          </div>

        <h2 className="text-headline-2xl font-bold text-on-surface tracking-tight mb-3">
          {displayTitle}
        </h2>

        <div className="space-y-4 mb-6 w-full text-left">
          <div className="text-body-base text-on-surface-variant leading-relaxed prose prose-sm max-w-none prose-p:text-on-surface-variant prose-strong:text-primary">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{displayDesc}</ReactMarkdown>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {typeof totalQuestions === 'number' && totalQuestions > 0 && (
              <div className="p-3 rounded-xl bg-surface-container border border-outline-variant text-center">
                <div className="text-label-xs text-on-surface-variant">Questions</div>
                <div className="text-label-sm font-bold text-on-surface tabular-nums mt-0.5">
                  {totalQuestions}
                </div>
              </div>
            )}
            <div className="p-3 rounded-xl bg-surface-container border border-outline-variant text-center">
              <div className="text-label-xs text-on-surface-variant">Duration</div>
              <div className="text-label-sm font-bold text-on-surface tabular-nums mt-0.5">
                {formatDurationMinutes(durationSeconds)}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-surface-container border border-outline-variant text-center">
              <div className="text-label-xs text-on-surface-variant">Mode</div>
              <div className="text-label-sm font-bold text-primary mt-0.5 inline-flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Focus
              </div>
            </div>
          </div>

          {hasSavedSession && savedSession && (
            <div className="p-4 rounded-xl bg-secondary-fixed-dim/15 border border-secondary/30 space-y-2.5">
              <div className="text-label-xs font-bold text-secondary uppercase tracking-wider">
                {savedSession.isPaused
                  ? 'You paused this exam earlier'
                  : 'Previous attempt was interrupted'}
              </div>
              <p className="text-label-sm text-on-surface-variant">
                Your progress is automatically saved in this browser. Pick up right where you left off, or abort to start fresh.
              </p>
              <div className="flex flex-wrap items-center gap-4 text-label-xs font-semibold text-on-surface">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
                  {savedSession.answeredCount}/{savedSession.totalCount ?? totalQuestions ?? '?'} answered
                </span>
                {savedSession.timeLeft !== null && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-primary" />
                    {formatTimeLeft(savedSession.timeLeft)} left
                  </span>
                )}
              </div>
            </div>
          )}

          {!hasSavedSession && (
            <p className="text-label-xs text-on-surface-variant text-center">
              Full focus mode hides navigation menus. Your progress auto-saves so you can pause, resume, continue after an interruption, or abort anytime.
            </p>
          )}

          {is2017 && (
            <p className="text-label-xs text-primary font-bold tracking-wider text-center">
              Under Active Review
            </p>
          )}
        </div>

        {hasSavedSession ? (
          <div className="flex flex-col gap-2.5 w-full">
            <button
              type="button"
              onClick={onResume || onAccept}
              className="btn-primary w-full inline-flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              Resume Exam
            </button>
            <div className="flex flex-col sm:flex-row gap-2.5 w-full">
              {onDiscard && (
                <button
                  type="button"
                  onClick={onDiscard}
                  className="flex-1 py-2.5 px-4 rounded-lg border border-error/30 bg-error-container/20 text-error hover:bg-error-container/40 transition-colors text-label-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Abort &amp; Start Fresh
                </button>
              )}
              <button type="button" onClick={onGoBack} className="btn-secondary flex-1">
                Go Back
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-3 w-full">
            <button type="button" onClick={onGoBack} className="btn-secondary flex-1">
              Go Back
            </button>
            <button type="button" onClick={onAccept} className="btn-primary flex-1">
              Start Focus Exam
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
