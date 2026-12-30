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
  topicMeta,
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
    <div className="space-y-8 animate-in zoom-in-95 max-w-4xl mx-auto pb-12">
      <div className="card p-6 sm:p-10 text-center space-y-7">
        <div className="space-y-2">
          <div className="text-5xl mb-3">
            {pct >= 80 ? '🎖️' : pct >= 50 ? '📄' : '💪'}
          </div>
          <h2 className="text-headline-2xl font-bold text-on-surface tracking-tight">
            Exam <span className="text-gradient">Results</span>
          </h2>
          <p className="text-body-base text-on-surface-variant">
            You&apos;ve completed the{' '}
            <span className="font-semibold text-on-surface">
              {selectedCategory === 'all' ? 'Full Mock' : selectedCategory}
            </span>{' '}
            {isMicro ? 'course exam prep.' : 'simulation.'}
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-xs font-bold border ${
                passed
                  ? 'bg-secondary-fixed-dim/30 text-secondary border-secondary/30'
                  : 'bg-error-container/30 text-error border-error/30'
              }`}
            >
              {passed ? 'Passed (50% Benchmark Met)' : 'Below 50% Benchmark'}
            </span>
            {defineQuestions.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-xs font-bold border bg-tertiary-container/40 text-on-tertiary-container border-tertiary/30">
                <PenLine className="w-3.5 h-3.5" />
                {defineQuestions.length} Written to Self-Check
                {selfCheckedCorrect > 0 ? ` (${selfCheckedCorrect} marked right)` : ''}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
          <div className="p-5 rounded-xl bg-surface-container border border-outline-variant">
            <div className="text-headline-2xl font-bold text-on-surface tabular-nums">{pct}%</div>
            <div className="text-label-xs text-on-surface-variant font-medium mt-1">
              {defineQuestions.length > 0 ? 'Auto-Graded' : 'Score'}
            </div>
          </div>
          <div className="p-5 rounded-xl bg-surface-container border border-outline-variant">
            <div className="text-headline-2xl font-bold text-primary tabular-nums">
              {quizScore.correct}/{gradableTotal}
            </div>
            <div className="text-label-xs text-on-surface-variant font-medium mt-1">Correct</div>
          </div>
          <div className="p-5 rounded-xl bg-surface-container border border-outline-variant">
            <div
              className={`text-headline-2xl font-bold tabular-nums ${
                quizScore.correct === gradableTotal ? 'text-secondary' : 'text-tertiary'
              }`}
            >
              +{earnedXp}
            </div>
            <div className="text-label-xs text-on-surface-variant font-medium mt-1">XP Earned</div>
          </div>
          <div className="p-5 rounded-xl bg-surface-container border border-outline-variant">
            <div className={`text-sm font-bold tabular-nums ${timeLeft === 0 ? 'text-error' : 'text-secondary'}`}>
              {timeLeft === 0
                ? "Time's up!"
                : formatTime(
                    Math.max(
                      0,
                      getExamDurationSeconds(filteredQuestions.length, selectedCategory) -
                        (timeLeft || 0),
                    ),
                  )}
            </div>
            <div className="text-label-xs text-on-surface-variant font-medium mt-1">Time Used</div>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-primary-container/30 border border-primary/20 max-w-xl mx-auto">
          <p className="text-headline-xl-mobile font-bold text-on-surface">
            &quot;{getHumorMessage(pct)}&quot;
          </p>
        </div>

        <div className="max-w-xl mx-auto text-left space-y-4">
          <h3 className="text-label-sm text-on-surface-variant font-bold tracking-wider flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            {isMicro ? 'Chapter Breakdown' : 'Exam Breakdown'}
          </h3>
          <div className="space-y-3">
            {breakdown.map(({ label, total, correct, written, percent }) => (
              <div
                key={label}
                className="p-4 rounded-xl bg-surface-container border border-outline-variant group hover:border-primary/30 transition-all"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-surface-container-highest flex items-center justify-center text-sm">
                      {topicMeta[label]?.icon || (isMicro ? '🔌' : '📝')}
                    </div>
                    <span className="text-label-sm font-bold text-on-surface">{label}</span>
                  </div>
                  <span
                    className={`text-label-xs font-bold tabular-nums ${
                      percent === null
                        ? 'text-on-surface-variant'
                        : percent >= 70
                          ? 'text-secondary'
                          : percent >= 50
                            ? 'text-tertiary'
                            : 'text-error'
                    }`}
                  >
                    {percent === null ? 'Written' : `${percent}%`}
                  </span>
                </div>
                {percent !== null && (
                  <div className="progress-bar">
                    <div
                      className={`progress-bar-fill ${
                        percent >= 70 ? '!bg-secondary' : percent >= 50 ? '!bg-tertiary' : '!bg-error'
                      }`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                )}
                <span className="text-label-xs text-on-surface-variant mt-1.5 block">
                  {total > 0 ? `${correct}/${total} objective correct` : ''}
                  {total > 0 && written > 0 ? ' · ' : ''}
                  {written > 0 ? `${written} define question${written !== 1 ? 's' : ''}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button type="button" onClick={onReview} className="btn-primary">
            Review One-by-One
          </button>
          <button type="button" onClick={onRestart} className="btn-secondary">
            Retake Exam
          </button>
          <button type="button" onClick={handleExitClick} className="btn-ghost">
            {isMicro ? 'Back to Microcomputer' : 'Exit'}
          </button>
        </div>
      </div>

      {/* Full Answer Key & Explanations Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-headline-xl-mobile font-bold text-on-surface flex items-center gap-2">
              <BookOpenCheck className="w-5 h-5 text-primary" />
              Answer Key &amp; Explanations
            </h3>
            <p className="text-label-sm text-on-surface-variant mt-0.5">
              Compare your answer against the official key and read the full explanation for every question.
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
              className={`px-3.5 py-1.5 rounded-full text-label-xs font-bold border transition-colors ${
                reviewFilter === pill.key
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:text-on-surface'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {visibleReviewItems.length === 0 ? (
          <div className="card p-8 text-center text-on-surface-variant text-label-sm">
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
                  <span className="badge-easy inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Self: Correct
                  </span>
                ) : selfGrade === 'review' ? (
                  <span className="badge-medium inline-flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Self: Review
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container text-label-xs font-bold inline-flex items-center gap-1">
                    <PenLine className="w-3 h-3" /> Define
                  </span>
                )
              ) : isCorrect ? (
                <span className="badge-easy inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Correct
                </span>
              ) : isSkipped ? (
                <span className="px-2.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-label-xs font-bold inline-flex items-center gap-1">
                  <MinusCircle className="w-3 h-3" /> Skipped
                </span>
              ) : (
                <span className="badge-hard inline-flex items-center gap-1">
                  <XCircle className="w-3 h-3" /> Incorrect
                </span>
              );

              return (
                <article
                  key={q.id}
                  className="card p-5 sm:p-6 space-y-4 border border-outline-variant"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container text-label-xs font-bold tabular-nums">
                        Q.{idx + 1}
                      </span>
                      {q.chapter && (
                        <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-label-xs font-medium">
                          {q.chapter}
                        </span>
                      )}
                      {statusBadge}
                    </div>
                  </div>

                  <div className="text-body-base font-medium text-on-surface prose prose-sm max-w-none prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary">
                    <SafeMarkdown content={q.question} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-label-sm">
                    <div
                      className={`p-3 rounded-xl border ${
                        isDef
                          ? 'bg-surface-container border-outline-variant'
                          : isCorrect
                            ? 'bg-secondary-fixed-dim/15 border-secondary/30'
                            : isSkipped
                              ? 'bg-surface-container border-outline-variant'
                              : 'bg-error-container/20 border-error/30'
                      }`}
                    >
                      <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                        Your Answer
                      </div>
                      <div className="text-on-surface whitespace-pre-wrap">
                        {ans || 'Not answered'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border bg-secondary-fixed-dim/10 border-secondary/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-secondary mb-1">
                        {isDef ? 'Model Answer' : 'Correct Answer'}
                      </div>
                      <div className="text-on-surface font-medium">{q.answer}</div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-primary-container/20 border border-primary/20 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                      Explanation
                    </div>
                    <div className="text-label-sm text-on-surface-variant leading-relaxed prose prose-sm max-w-none prose-p:text-on-surface-variant prose-strong:text-primary prose-code:text-secondary">
                      <SafeMarkdown
                        content={q.explanation || `Correct answer: **${q.answer}**.`}
                      />
                    </div>
                  </div>

                  {isDef && onSelfGrade && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-label-xs text-on-surface-variant">Self-grade:</span>
                      <button
                        type="button"
                        onClick={() => onSelfGrade(q.id, 'correct')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-label-xs font-bold transition-colors ${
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
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-label-xs font-bold transition-colors ${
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
