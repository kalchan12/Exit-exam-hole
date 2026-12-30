'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  XCircle,
  MinusCircle,
  PenLine,
  AlertCircle,
} from 'lucide-react';
import { isMicrocomputerSource, type Question } from '@/lib/dataLoader';
import { getExamDurationSeconds } from '@/lib/constants/exam';
import { XP_CORRECT_ANSWER, XP_EXAM_COMPLETED, XP_PERFECT_SCORE_BONUS } from '@/lib/constants/game';
import SafeMarkdown from '@/components/ui/SafeMarkdown';

type ReviewFilter = 'all' | 'incorrect' | 'correct' | 'skipped' | 'define';

interface ExamResultsViewProps {
  quizScore: { correct: number; total: number; writtenCount?: number };
  filteredQuestions: Question[];
  userAnswers: Record<string, string>;
  selfGrades?: Record<string, 'correct' | 'review'>;
  timeLeft: number | null;
  selectedCategory: string | null;
  department: string | null;
  earnedXp?: number | null;
  topicMeta: Record<string, { icon: string; gradient: string; border: string }>;
  formatTime: (seconds: number) => string;
  getHumorMessage: (percentage: number) => string;
  onSelfGrade?: (questionId: string, grade: 'correct' | 'review') => void;
  onReview: () => void;
  onRestart: () => void;
  onExit?: () => void;
}

export default function ExamResultsView({
  quizScore,
  filteredQuestions,
  userAnswers,
  selfGrades = {},
  timeLeft,
  selectedCategory,
  department,
  earnedXp: actualEarnedXp,
  formatTime,
  getHumorMessage,
  onSelfGrade,
  onReview,
  onRestart,
  onExit,
}: ExamResultsViewProps) {
  const router = useRouter();
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  const isMicro = isMicrocomputerSource(selectedCategory);
  const autoGradableQuestions = useMemo(
    () => filteredQuestions.filter(q => q.type !== 'define' && q.options.length > 0),
    [filteredQuestions],
  );
  const defineQuestions = useMemo(
    () => filteredQuestions.filter(q => q.type === 'define' || q.options.length === 0),
    [filteredQuestions],
  );

  const gradableTotal = autoGradableQuestions.length || quizScore.total;
  const pct = gradableTotal > 0 ? Math.round((quizScore.correct / gradableTotal) * 100) : 0;
  const passed = pct >= 50;

  const answeredCount = useMemo(
    () => Object.values(userAnswers).filter(v => v.trim().length > 0).length,
    [userAnswers],
  );
  const fallbackXp =
    answeredCount === 0
      ? 0
      : quizScore.correct * XP_CORRECT_ANSWER +
        XP_EXAM_COMPLETED +
        (gradableTotal > 0 && quizScore.correct === gradableTotal ? XP_PERFECT_SCORE_BONUS : 0);
  const earnedXp = typeof actualEarnedXp === 'number' ? actualEarnedXp : fallbackXp;

  const breakdown = useMemo(() => {
    const grouped = new Map<string, { total: number; correct: number; written: number }>();
    for (const q of filteredQuestions) {
      const key = isMicro && q.chapter ? q.chapter : q.topic;
      const current = grouped.get(key) || { total: 0, correct: 0, written: 0 };
      if (q.type === 'define' || q.options.length === 0) {
        current.written += 1;
      } else {
        current.total += 1;
        if (userAnswers[q.id] === q.answer) current.correct += 1;
      }
      grouped.set(key, current);
    }
    return Array.from(grouped.entries()).map(([label, stats]) => ({
      label,
      total: stats.total,
      correct: stats.correct,
      written: stats.written,
      percent: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : null,
    }));
  }, [filteredQuestions, userAnswers, isMicro]);

  const filterCounts = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let skipped = 0;
    let define = 0;
    for (const q of filteredQuestions) {
      const isDef = q.type === 'define' || q.options.length === 0;
      const ans = (userAnswers[q.id] || '').trim();
      if (isDef) {
        define += 1;
      } else if (!ans) {
        skipped += 1;
      } else if (ans === q.answer) {
        correct += 1;
      } else {
        incorrect += 1;
      }
    }
    return { all: filteredQuestions.length, correct, incorrect, skipped, define };
  }, [filteredQuestions, userAnswers]);

  const visibleReviewItems = useMemo(() => {
    return filteredQuestions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => {
        const isDef = q.type === 'define' || q.options.length === 0;
        const ans = (userAnswers[q.id] || '').trim();
        if (reviewFilter === 'all') return true;
        if (reviewFilter === 'define') return isDef;
        if (reviewFilter === 'skipped') return !isDef && !ans;
        if (reviewFilter === 'correct') return !isDef && ans === q.answer;
        if (reviewFilter === 'incorrect') return !isDef && Boolean(ans) && ans !== q.answer;
        return true;
      });
  }, [filteredQuestions, userAnswers, reviewFilter]);

  const selfCheckedCorrect = useMemo(
    () => defineQuestions.filter(q => selfGrades[q.id] === 'correct').length,
    [defineQuestions, selfGrades],
  );

  const handleExitClick = () => {
    onExit?.();
    if (isMicro) {
      router.push('/microcomputer');
    } else if (department) {
      router.push(`/exam?department=${encodeURIComponent(department)}`);
    } else {
      router.push('/exam');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300 max-w-4xl mx-auto pb-12">
      {/* Results Summary Hero */}
      <section className="overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 shadow-ambient-md">
        <div
          className={`h-1.5 w-full ${
            passed ? 'bg-gradient-to-r from-secondary to-primary' : 'bg-gradient-to-r from-error to-tertiary'
          }`}
        />
        <div className="p-6 sm:p-10 text-center space-y-7">
          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
              {selectedCategory === 'all' ? 'Full Mock Simulation' : selectedCategory}
            </div>
            <h2 className="text-headline-3xl font-extrabold text-on-surface tracking-tight">
              {pct}% <span className="text-on-surface-variant font-semibold text-headline-xl">({quizScore.correct}/{gradableTotal})</span>
            </h2>
            <p className="text-body-base text-on-surface-variant max-w-lg mx-auto">
              {getHumorMessage(pct)}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-xs font-semibold border ${
                  passed
                    ? 'bg-secondary/[0.08] text-secondary border-secondary/25'
                    : 'bg-error/[0.08] text-error border-error/25'
                }`}
              >
                {passed ? 'Passed · 50% Benchmark Met' : 'Below 50% Benchmark'}
              </span>
              {defineQuestions.length > 0 && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-xs font-semibold border border-outline-variant text-on-surface-variant bg-surface-container-low">
                  <PenLine className="w-3.5 h-3.5 text-primary" />
                  {defineQuestions.length} Define to Self-Check
                  {selfCheckedCorrect > 0 ? ` · ${selfCheckedCorrect} marked right` : ''}
                </span>
              )}
            </div>
          </div>

          {/* Clean Hairline Metric Row */}
          <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-12 py-4 border-y border-outline-variant/60">
            <div>
              <div className="text-[24px] font-extrabold text-on-surface tabular-nums leading-none">
                {quizScore.correct}/{gradableTotal}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-1.5">Objective Correct</div>
            </div>
            <div>
              <div className="text-[24px] font-extrabold text-primary tabular-nums leading-none">
                +{earnedXp}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-1.5">XP Earned</div>
            </div>
            <div>
              <div
                className={`text-[24px] font-extrabold tabular-nums leading-none ${
                  timeLeft === 0 ? 'text-error' : 'text-secondary'
                }`}
              >
                {timeLeft === 0
                  ? '00:00'
                  : formatTime(
                      Math.max(
                        0,
                        getExamDurationSeconds(filteredQuestions.length, selectedCategory) -
                          (timeLeft || 0),
                      ),
                    )}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-1.5">Time Used</div>
            </div>
          </div>

          {/* Breakdown Rows */}
          <div className="max-w-xl mx-auto text-left space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-on-surface-variant flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5" />
              {isMicro ? 'Chapter Breakdown' : 'Topic Breakdown'}
            </h3>
            <div className="divide-y divide-outline-variant/60 border border-outline-variant/70 rounded-xl overflow-hidden bg-surface-container-low/40">
              {breakdown.map(({ label, total, correct, written, percent }) => (
                <div key={label} className="px-4 py-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-label-sm font-semibold text-on-surface">{label}</span>
                    <div className="flex items-center gap-3 text-label-xs tabular-nums">
                      <span className="text-on-surface-variant">
                        {total > 0 ? `${correct}/${total}` : ''}
                        {total > 0 && written > 0 ? ' · ' : ''}
                        {written > 0 ? `${written} define` : ''}
                      </span>
                      <span
                        className={`font-bold w-10 text-right ${
                          percent === null
                            ? 'text-on-surface-variant'
                            : percent >= 70
                              ? 'text-secondary'
                              : percent >= 50
                                ? 'text-tertiary'
                                : 'text-error'
                        }`}
                      >
                        {percent === null ? '—' : `${percent}%`}
                      </span>
                    </div>
                  </div>
                  {percent !== null && (
                    <div className="h-1.5 w-full rounded-full bg-outline-variant/50 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          percent >= 70 ? 'bg-secondary' : percent >= 50 ? 'bg-tertiary' : 'bg-error'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button type="button" onClick={onReview} className="btn-primary w-full sm:w-auto">
              Review One-by-One
            </button>
            <button type="button" onClick={onRestart} className="btn-secondary w-full sm:w-auto border border-outline-variant/80">
              Retake Exam
            </button>
            <button type="button" onClick={handleExitClick} className="btn-ghost w-full sm:w-auto">
              {isMicro ? 'Back to Microcomputer' : 'Exit'}
            </button>
          </div>
        </div>
      </section>

      {/* Complete Answer Key & Explanations */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h3 className="text-headline-xl-mobile font-bold text-on-surface flex items-center gap-2 tracking-tight">
              <BookOpenCheck className="w-5 h-5 text-primary" />
              Answer Key &amp; Explanations
            </h3>
            <p className="text-label-sm text-on-surface-variant mt-0.5">
              Your response, the official answer, and the full explanation for every item.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'all', label: `All (${filterCounts.all})` },
              { key: 'incorrect', label: `Incorrect (${filterCounts.incorrect})` },
              { key: 'skipped', label: `Skipped (${filterCounts.skipped})` },
              ...(filterCounts.define > 0
                ? [{ key: 'define' as const, label: `Define (${filterCounts.define})` }]
                : []),
              { key: 'correct', label: `Correct (${filterCounts.correct})` },
            ] as Array<{ key: ReviewFilter; label: string }>
          ).map(pill => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setReviewFilter(pill.key)}
              className={`px-3.5 py-1.5 rounded-lg text-label-xs font-semibold border transition-colors ${
                reviewFilter === pill.key
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-container-lowest dark:bg-surface-container-low text-on-surface-variant border-outline-variant/80 hover:text-on-surface'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {visibleReviewItems.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 p-8 text-center text-on-surface-variant text-label-sm">
            No questions match this filter.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleReviewItems.map(({ q, idx }) => {
              const isDef = q.type === 'define' || q.options.length === 0;
              const ans = (userAnswers[q.id] || '').trim();
              const isCorrect = !isDef && ans === q.answer;
              const isSkipped = !ans;
              const selfGrade = selfGrades[q.id];

              const statusBadge = isDef ? (
                selfGrade === 'correct' ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-secondary">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Self: Right
                  </span>
                ) : selfGrade === 'review' ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-tertiary">
                    <AlertCircle className="w-3.5 h-3.5" /> Self: Review
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-primary">
                    <PenLine className="w-3.5 h-3.5" /> Define
                  </span>
                )
              ) : isCorrect ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-secondary">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                </span>
              ) : isSkipped ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-on-surface-variant">
                  <MinusCircle className="w-3.5 h-3.5" /> Skipped
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-error">
                  <XCircle className="w-3.5 h-3.5" /> Incorrect
                </span>
              );

              return (
                <article
                  key={q.id}
                  className="rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 p-5 sm:p-6 space-y-4 shadow-ambient"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                      <span className="text-primary tabular-nums">Q.{String(idx + 1).padStart(2, '0')}</span>
                      {q.chapter && (
                        <>
                          <span className="text-outline">•</span>
                          <span>{q.chapter}</span>
                        </>
                      )}
                    </div>
                    {statusBadge}
                  </div>

                  <div className="text-body-base font-semibold text-on-surface leading-relaxed prose prose-sm max-w-none prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary">
                    <SafeMarkdown content={q.question} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-label-sm">
                    <div
                      className={`p-3.5 rounded-xl border ${
                        isDef || isSkipped
                          ? 'bg-surface-container-low/80 dark:bg-surface-container/60 border-outline-variant/70'
                          : isCorrect
                            ? 'bg-secondary/[0.08] border-secondary/30'
                            : 'bg-error/[0.08] border-error/30'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-on-surface-variant mb-1">
                        Your Answer
                      </div>
                      <div className="text-on-surface whitespace-pre-wrap">
                        {ans || 'Not answered'}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border bg-secondary/[0.08] border-secondary/30">
                      <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-secondary mb-1">
                        {isDef ? 'Model Answer' : 'Correct Answer'}
                      </div>
                      <div className="text-on-surface font-medium">{q.answer}</div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-outline-variant/60">
                    <div className="border-l-2 border-primary pl-4 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                        Explanation
                      </div>
                      <div className="text-label-sm text-on-surface-variant leading-relaxed prose prose-sm max-w-none prose-p:text-on-surface-variant prose-strong:text-on-surface prose-code:text-secondary">
                        <SafeMarkdown
                          content={q.explanation || `Correct answer: **${q.answer}**.`}
                        />
                      </div>
                    </div>
                  </div>

                  {isDef && onSelfGrade && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-label-xs text-on-surface-variant">Self-grade:</span>
                      <button
                        type="button"
                        onClick={() => onSelfGrade(q.id, 'correct')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-label-xs font-semibold transition-colors ${
                          selfGrade === 'correct'
                            ? 'bg-secondary text-on-secondary border-secondary'
                            : 'border-outline-variant text-on-surface-variant hover:border-secondary hover:text-secondary'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" /> Got it right
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelfGrade(q.id, 'review')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-label-xs font-semibold transition-colors ${
                          selfGrade === 'review'
                            ? 'bg-tertiary text-on-tertiary border-tertiary'
                            : 'border-outline-variant text-on-surface-variant hover:border-tertiary hover:text-tertiary'
                        }`}
                      >
                        <AlertCircle className="w-3 h-3" /> Needs review
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
