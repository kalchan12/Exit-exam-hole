'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3 } from 'lucide-react';
import type { Question } from '@/lib/dataLoader';
import { getExamDurationSeconds } from '@/lib/constants/exam';
import { XP_CORRECT_ANSWER, XP_EXAM_COMPLETED, XP_PERFECT_SCORE_BONUS } from '@/lib/constants/game';

interface ExamResultsViewProps {
  quizScore: { correct: number; total: number };
  filteredQuestions: Question[];
  userAnswers: Record<string, string>;
  timeLeft: number | null;
  selectedCategory: string | null;
  department: string | null;
  earnedXp?: number | null;
  topicMeta: Record<string, { icon: string; gradient: string; border: string }>;
  formatTime: (seconds: number) => string;
  getHumorMessage: (percentage: number) => string;
  onReview: () => void;
  onRestart: () => void;
  onExit?: () => void;
}

export default function ExamResultsView({
  quizScore,
  filteredQuestions,
  userAnswers,
  timeLeft,
  selectedCategory,
  department,
  earnedXp: actualEarnedXp,
  topicMeta,
  formatTime,
  getHumorMessage,
  onReview,
  onRestart,
  onExit,
}: ExamResultsViewProps) {
  const router = useRouter();
  const answeredCount = Object.keys(userAnswers).length;
  const pct = quizScore.total > 0 ? Math.round((quizScore.correct / quizScore.total) * 100) : 0;
  const passed = pct >= 50;
  const fallbackXp =
    answeredCount === 0
      ? 0
      : quizScore.correct * XP_CORRECT_ANSWER +
        XP_EXAM_COMPLETED +
        (quizScore.total > 0 && quizScore.correct === quizScore.total ? XP_PERFECT_SCORE_BONUS : 0);
  const earnedXp = typeof actualEarnedXp === 'number' ? actualEarnedXp : fallbackXp;

  const topicBreakdown = useMemo(() => {
    const grouped = new Map<string, { total: number; correct: number }>();
    for (const q of filteredQuestions) {
      const current = grouped.get(q.topic) || { total: 0, correct: 0 };
      current.total += 1;
      if (userAnswers[q.id] === q.answer) current.correct += 1;
      grouped.set(q.topic, current);
    }
    return Array.from(grouped.entries()).map(([topic, stats]) => ({
      topic,
      total: stats.total,
      correct: stats.correct,
      percent: Math.round((stats.correct / stats.total) * 100),
    }));
  }, [filteredQuestions, userAnswers]);

  return (
    <div className="card p-8 sm:p-12 text-center space-y-8 animate-in zoom-in-95 max-w-3xl mx-auto">
      <div className="space-y-2">
        <div className="text-5xl mb-4">
          {pct >= 80 ? '\uD83C\uDF96\uFE0F' : pct >= 50 ? '\uD83D\uDCC4' : '\uD83D\uDC80'}
        </div>
        <h2 className="text-headline-2xl font-bold text-on-surface tracking-tight">
          Exam <span className="text-gradient">Results</span>
        </h2>
        <p className="text-body-base text-on-surface-variant">
          You&apos;ve completed the {selectedCategory === 'all' ? 'Full Mock' : selectedCategory} simulation.
        </p>
        <div className="pt-1">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-xs font-bold border ${
              passed
                ? 'bg-secondary-fixed-dim/30 text-secondary border-secondary/30'
                : 'bg-error-container/30 text-error border-error/30'
            }`}
          >
            {passed ? 'Passed (50% Exit Exam Benchmark Met)' : 'Below 50% Exit Exam Benchmark'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
        <div className="p-5 rounded-xl bg-surface-container border border-outline-variant">
          <div className="text-headline-2xl font-bold text-on-surface">{pct}%</div>
          <div className="text-label-xs text-on-surface-variant font-medium mt-1">Score</div>
        </div>
        <div className="p-5 rounded-xl bg-surface-container border border-outline-variant">
          <div className="text-headline-2xl font-bold text-primary">
            {quizScore.correct}/{quizScore.total}
          </div>
          <div className="text-label-xs text-on-surface-variant font-medium mt-1">Correct</div>
        </div>
        <div className="p-5 rounded-xl bg-surface-container border border-outline-variant">
          <div
            className={`text-headline-2xl font-bold ${
              quizScore.correct === quizScore.total ? 'text-secondary' : 'text-tertiary'
            }`}
          >
            +{earnedXp}
          </div>
          <div className="text-label-xs text-on-surface-variant font-medium mt-1">XP Earned</div>
        </div>
        <div className="p-5 rounded-xl bg-surface-container border border-outline-variant">
          <div className={`text-sm font-bold ${timeLeft === 0 ? 'text-error' : 'text-secondary'}`}>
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
          <div className="text-label-xs text-on-surface-variant font-medium mt-1">Time</div>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-primary-container/30 border border-primary/20 max-w-xl mx-auto">
        <p className="text-headline-xl-mobile font-bold text-on-surface">
          &quot;{getHumorMessage(pct)}&quot;
        </p>
      </div>

      <div className="max-w-xl mx-auto text-left space-y-5">
        <h3 className="text-label-sm text-on-surface-variant font-bold tracking-wider flex items-center gap-2">
          <BarChart3 className="w-4 h-4" /> Exam Breakdown
        </h3>
        <div className="space-y-4">
          {topicBreakdown.map(({ topic, total, correct, percent }) => (
            <div
              key={topic}
              className="p-4 rounded-xl bg-surface-container border border-outline-variant group hover:border-primary/30 transition-all"
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-surface-container-highest flex items-center justify-center text-sm">
                    {topicMeta[topic]?.icon || '\uD83D\uDCDD'}
                  </div>
                  <span className="text-label-sm font-bold text-on-surface">{topic}</span>
                </div>
                <span
                  className={`text-label-xs font-bold ${
                    percent >= 70 ? 'text-secondary' : percent >= 50 ? 'text-tertiary' : 'text-error'
                  }`}
                >
                  {percent}%
                </span>
              </div>
              <div className="progress-bar">
                <div
                  className={`progress-bar-fill ${
                    percent >= 70 ? '!bg-secondary' : percent >= 50 ? '!bg-tertiary' : '!bg-error'
                  }`}
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="text-label-xs text-on-surface-variant mt-1.5 block">
                {correct}/{total} correct
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <button onClick={onReview} className="btn-primary">
          Review Answers
        </button>
        <button onClick={onRestart} className="btn-secondary">
          Restart Exam
        </button>
        <button
          onClick={() => {
            onExit?.();
            if (department) {
              router.push(`/exam?department=${encodeURIComponent(department)}`);
            } else {
              router.push('/exam');
            }
          }}
          className="btn-ghost"
        >
          Exit
        </button>
      </div>
    </div>
  );
}
