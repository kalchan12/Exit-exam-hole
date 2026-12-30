'use client';

import type { Question } from '@/lib/dataLoader';
import { Flag, X } from 'lucide-react';

interface ExamNavigatorProps {
  filteredQuestions: Question[];
  userAnswers: Record<string, string>;
  selfGrades?: Record<string, 'correct' | 'review'>;
  visitedQuestionIds?: Set<string>;
  flaggedQuestionIds?: Set<string>;
  currentIndex: number;
  isReviewMode: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onNavigate: (index: number) => void;
  onFinish: () => void;
  onBackToResults?: () => void;
}

export default function ExamNavigator({
  filteredQuestions,
  userAnswers,
  selfGrades,
  visitedQuestionIds,
  flaggedQuestionIds,
  currentIndex,
  isReviewMode,
  mobileOpen = false,
  onCloseMobile,
  onNavigate,
  onFinish,
  onBackToResults,
}: ExamNavigatorProps) {
  const answeredCount = filteredQuestions.filter(
    q => (userAnswers[q.id] || '').trim().length > 0,
  ).length;
  const pct = filteredQuestions.length > 0 ? (answeredCount / filteredQuestions.length) * 100 : 0;

  const content = (
    <>
      <div className="p-4 border-b border-outline-variant bg-surface">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-headline-xl-mobile font-bold text-on-surface">Overview</h3>
          {mobileOpen && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
              aria-label="Close navigator"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="progress-bar flex-1">
            <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-label-xs font-bold text-on-surface-variant w-12 text-right tabular-nums">
            {answeredCount}/{filteredQuestions.length}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        <div className="flex flex-wrap gap-x-4 gap-y-2 mb-5">
          <div className="flex items-center gap-1.5 text-label-xs text-on-surface-variant">
            <div className="w-2.5 h-2.5 rounded-full bg-secondary-fixed-dim" /> Answered
          </div>
          <div className="flex items-center gap-1.5 text-label-xs text-on-surface-variant">
            <div className="w-2.5 h-2.5 rounded-full bg-tertiary-fixed-dim" /> Skipped
          </div>
          <div className="flex items-center gap-1.5 text-label-xs text-on-surface-variant">
            <Flag className="w-2.5 h-2.5 text-tertiary" /> Flagged
          </div>
          <div className="flex items-center gap-1.5 text-label-xs text-on-surface-variant">
            <div className="w-2.5 h-2.5 rounded-full bg-surface-container border border-outline-variant" /> Unseen
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {filteredQuestions.map((q, idx) => {
            const isCurrent = currentIndex === idx;
            const isDef = q.type === 'define' || q.options.length === 0;
            const answerVal = (userAnswers[q.id] || '').trim();
            const isAnswered = answerVal.length > 0;
            const isSkipped = !isAnswered && Boolean(visitedQuestionIds?.has(q.id));
            const isFlagged = Boolean(flaggedQuestionIds?.has(q.id));
            const isCorrectFlag = isReviewMode
              ? isDef
                ? selfGrades?.[q.id] === 'correct'
                : answerVal === q.answer
              : false;
            const isWrong = isReviewMode
              ? isDef
                ? selfGrades?.[q.id] === 'review'
                : isAnswered && answerVal !== q.answer
              : false;

            let btnClass =
              'relative aspect-square rounded-lg flex items-center justify-center text-label-xs font-medium transition-all border ';

            if (isCurrent) {
              btnClass +=
                'bg-primary text-on-primary shadow-md ring-2 ring-primary ring-offset-2 ring-offset-surface-container-lowest scale-105 z-10 border-primary';
            } else if (isReviewMode) {
              if (isCorrectFlag) {
                btnClass += 'bg-secondary-fixed-dim text-on-secondary-fixed border-secondary/30';
              } else if (isWrong) {
                btnClass += 'bg-error-container text-on-error-container border-error/30';
              } else {
                btnClass += 'bg-surface-container border-outline-variant text-on-surface-variant';
              }
            } else if (isAnswered) {
              btnClass +=
                'bg-secondary-fixed-dim text-on-secondary-fixed border-secondary/30 hover:brightness-95';
            } else if (isSkipped) {
              btnClass +=
                'bg-tertiary-fixed-dim text-on-tertiary-fixed border-tertiary/30 hover:brightness-95';
            } else {
              btnClass +=
                'bg-surface-container border-outline-variant text-on-surface-variant hover:bg-surface-container-high';
            }

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  onNavigate(idx);
                  onCloseMobile?.();
                }}
                className={btnClass}
                aria-label={`Question ${idx + 1}${isFlagged ? ' (flagged)' : ''}`}
              >
                {idx + 1}
                {isFlagged && (
                  <span
                    className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-tertiary border border-surface-container-lowest"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t border-outline-variant bg-surface-container-low text-center">
        {isReviewMode ? (
          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              onBackToResults?.();
            }}
            className="w-full py-2 rounded-lg bg-primary text-on-primary text-label-sm font-medium hover:brightness-110 transition-all"
          >
            Back to Results
          </button>
        ) : (
          <>
            <span className="text-label-xs text-on-surface-variant block mb-2">Ready to grade?</span>
            <button
              type="button"
              onClick={() => {
                onCloseMobile?.();
                onFinish();
              }}
              disabled={answeredCount === 0}
              className="w-full py-2 rounded-lg border border-outline text-label-sm font-medium text-on-surface hover:bg-surface-container-high transition-colors disabled:opacity-40"
            >
              Submit &amp; Finish
            </button>
          </>
        )}
      </div>
    </>
  );

  return (
    <>
      <aside className="w-[280px] shrink-0 h-full flex flex-col bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm overflow-hidden max-lg:hidden">
        {content}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex justify-end bg-black/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Exam question navigator"
          onClick={onCloseMobile}
        >
          <aside
            className="w-[min(320px,88vw)] h-full flex flex-col bg-surface-container-lowest border-l border-outline-variant shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
