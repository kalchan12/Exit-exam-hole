'use client';

import { Check, X as XIcon, ChevronLeft, ChevronRight, Flag, PenLine, CheckCircle2, AlertCircle } from 'lucide-react';
import type { Question } from '@/lib/dataLoader';
import { DIFFICULTY_COLORS } from '@/lib/constants/exam';
import { XP_CORRECT_ANSWER } from '@/lib/constants/game';
import { toSafeImageUrl } from '@/lib/sanitizeUrl';
import SafeMarkdown from '@/components/ui/SafeMarkdown';

interface ExamQuestionPanelProps {
  question: Question;
  index: number;
  total: number;
  userAnswers: Record<string, string>;
  selfGrades?: Record<string, 'correct' | 'review'>;
  isReviewMode: boolean;
  isFlagged?: boolean;
  onToggleFlag?: () => void;
  onSelectAnswer: (answer: string) => void;
  onSelfGrade?: (questionId: string, grade: 'correct' | 'review') => void;
  onNext: () => void;
  onPrevious: () => void;
  hasNext: boolean;
  hasPrevious: boolean;
}

export default function ExamQuestionPanel({
  question,
  index,
  total,
  userAnswers,
  selfGrades,
  isReviewMode,
  isFlagged = false,
  onToggleFlag,
  onSelectAnswer,
  onSelfGrade,
  onNext,
  onPrevious,
  hasNext,
  hasPrevious,
}: ExamQuestionPanelProps) {
  const extraImage =
    question.imageUrl && !question.question.includes(question.imageUrl)
      ? toSafeImageUrl(question.imageUrl)
      : null;

  const isDefine = question.type === 'define' || question.options.length === 0;
  const isTrueFalse = question.type === 'true_false';
  const userAnswer = userAnswers[question.id] ?? '';
  const hasAnswer = userAnswer.trim().length > 0;
  const selfGrade = selfGrades?.[question.id];

  const typeLabel = isDefine ? 'Define' : isTrueFalse ? 'True / False' : 'Multiple Choice';

  return (
    <main className="flex-1 overflow-y-auto pr-2 pb-12 custom-scrollbar">
      <div className="max-w-[800px] mx-auto flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-primary-container text-on-primary-container px-3 py-1 rounded-full text-label-xs font-bold shadow-sm">
              Q.{String(index + 1).padStart(2, '0')} / {total}
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container border border-outline-variant text-label-xs font-medium text-on-surface-variant">
              {typeLabel}
            </span>
            <span className={DIFFICULTY_COLORS[question.difficulty] || 'badge-medium'}>
              {question.difficulty}
            </span>
            {question.chapter && (
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-label-xs font-medium text-on-surface-variant">
                {question.chapter}
              </span>
            )}
            {isReviewMode && !isDefine && hasAnswer && userAnswer === question.answer && (
              <span className="badge-easy">Correct</span>
            )}
            {isReviewMode && !isDefine && hasAnswer && userAnswer !== question.answer && (
              <span className="badge-hard">Incorrect</span>
            )}
            {isReviewMode && !hasAnswer && (
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-label-xs font-bold">
                Skipped
              </span>
            )}
            {isReviewMode && isDefine && selfGrade === 'correct' && (
              <span className="badge-easy">Self-checked: Correct</span>
            )}
            {isReviewMode && isDefine && selfGrade === 'review' && (
              <span className="badge-medium">Marked for Review</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {!isReviewMode && onToggleFlag && (
              <button
                type="button"
                onClick={onToggleFlag}
                aria-pressed={isFlagged}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-label-xs font-medium transition-colors ${
                  isFlagged
                    ? 'bg-tertiary-container text-on-tertiary-container border-tertiary/40'
                    : 'border-outline-variant text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                {isFlagged ? 'Flagged' : 'Flag'}
              </button>
            )}
            {!isDefine && (
              <div className="text-label-sm text-on-surface-variant">+{XP_CORRECT_ANSWER} XP</div>
            )}
          </div>
        </div>

        <div className="text-body-lg text-on-surface leading-relaxed prose prose-lg max-w-none prose-headings:text-on-surface prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary prose-pre:bg-surface-container prose-pre:border prose-pre:border-outline-variant">
          <SafeMarkdown
            content={question.question}
            imgClassName="max-w-full sm:max-w-md h-auto rounded-xl mx-auto my-6 border border-outline-variant shadow-sm"
            imgAltFallback="Question diagram"
            paragraphClassName="font-medium leading-relaxed"
          />

          {extraImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={extraImage}
              alt="Question diagram"
              className="max-w-full sm:max-w-md h-auto rounded-xl mx-auto my-4 border border-outline-variant shadow-sm"
            />
          )}
        </div>

        {isDefine ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor={`define-answer-${question.id}`}
                className="inline-flex items-center gap-2 text-label-xs font-bold text-on-surface-variant uppercase tracking-wider"
              >
                <PenLine className="w-3.5 h-3.5 text-primary" />
                {isReviewMode ? 'Your Written Answer' : 'Write Your Definition'}
              </label>
              <textarea
                id={`define-answer-${question.id}`}
                value={userAnswer}
                onChange={e => onSelectAnswer(e.target.value)}
                readOnly={isReviewMode}
                rows={4}
                placeholder={
                  isReviewMode
                    ? 'No written answer was entered during the exam.'
                    : 'Write your definition in your own words... The model answer and explanation will appear after you submit the exam.'
                }
                className={`input-field w-full resize-y min-h-[120px] leading-relaxed ${
                  isReviewMode ? 'bg-surface-container text-on-surface-variant cursor-default' : ''
                }`}
              />
            </div>

            {isReviewMode && onSelfGrade && (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-label-xs text-on-surface-variant font-medium">
                  Self-check your definition:
                </span>
                <button
                  type="button"
                  onClick={() => onSelfGrade(question.id, 'correct')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-label-xs font-bold transition-colors ${
                    selfGrade === 'correct'
                      ? 'bg-secondary text-on-secondary border-secondary'
                      : 'border-outline-variant text-on-surface-variant hover:border-secondary hover:text-secondary'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Got it right
                </button>
                <button
                  type="button"
                  onClick={() => onSelfGrade(question.id, 'review')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-label-xs font-bold transition-colors ${
                    selfGrade === 'review'
                      ? 'bg-tertiary text-on-tertiary border-tertiary'
                      : 'border-outline-variant text-on-surface-variant hover:border-tertiary hover:text-tertiary'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  Needs review
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className={`flex flex-col gap-3.5 ${isTrueFalse ? 'sm:flex-row' : ''}`}>
            {question.options.map((option, idx) => {
              const isSelected = userAnswer === option;
              const isCorrect = option === question.answer;

              let containerClass =
                `group relative flex items-center p-4 rounded-xl border transition-all overflow-hidden ${
                  isTrueFalse ? 'flex-1' : ''
                } ${isReviewMode ? 'cursor-default' : 'cursor-pointer'} `;
              let circleClass =
                'w-7 h-7 rounded-full border-2 flex items-center justify-center text-label-sm font-bold shrink-0 transition-colors ';

              if (isReviewMode) {
                containerClass += isCorrect
                  ? 'border-secondary bg-secondary-fixed-dim/10'
                  : isSelected
                    ? 'border-error bg-error-container/20'
                    : 'border-outline-variant bg-surface-container-lowest opacity-60';
                circleClass += isCorrect
                  ? 'border-secondary bg-secondary text-on-secondary'
                  : isSelected
                    ? 'border-error bg-error text-on-error'
                    : 'border-outline text-on-surface-variant';
              } else {
                containerClass += isSelected
                  ? 'border-primary bg-primary-container/10 shadow-sm'
                  : 'border-outline-variant bg-surface-container-lowest hover:border-primary-fixed-dim hover:shadow-sm';
                circleClass += isSelected
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline text-on-surface-variant group-hover:border-primary-fixed-dim';
              }

              const displayOption = isTrueFalse
                ? option
                : option.replace(/^[A-Z]\)\s?/, '');

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectAnswer(option)}
                  disabled={isReviewMode}
                  className={containerClass}
                >
                  <div className="flex items-center gap-4 relative z-10 w-full">
                    <div className={circleClass}>
                      {isReviewMode && isCorrect ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : isReviewMode && isSelected && !isCorrect ? (
                        <XIcon className="w-3.5 h-3.5" />
                      ) : isTrueFalse ? (
                        option[0]
                      ) : (
                        String.fromCharCode(65 + idx)
                      )}
                    </div>
                    <span
                      className={`text-body-base ${isSelected ? 'font-medium' : ''} text-on-surface text-left`}
                    >
                      {displayOption}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {isReviewMode && (
          <div className="pt-4 border-t border-outline-variant/60 animate-in slide-in-from-bottom-2">
            <div className="border-l-2 border-primary pl-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-primary uppercase tracking-[0.1em]">
                  {isDefine ? 'Model Definition & Explanation' : 'Answer Key & Explanation'}
                </span>
                {!isDefine && (
                  <span className="text-label-xs font-semibold text-secondary">
                    Correct: {question.answer}
                  </span>
                )}
              </div>
              <div className="text-body-base text-on-surface-variant leading-relaxed prose prose-sm max-w-none prose-p:text-on-surface-variant prose-strong:text-on-surface prose-code:text-secondary prose-pre:bg-surface-container prose-pre:border prose-pre:border-outline-variant">
                <SafeMarkdown
                  content={
                    question.explanation ||
                    `The correct answer is **${question.answer}**.`
                  }
                  imgAltFallback="Explanation diagram"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-between items-center pt-6 border-t border-outline-variant">
          <button
            type="button"
            onClick={onPrevious}
            disabled={!hasPrevious}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-outline-variant text-on-surface hover:bg-surface-container-low transition-colors text-label-sm font-medium disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!hasNext}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:brightness-110 transition-all text-label-sm font-bold shadow-sm disabled:opacity-50"
          >
            Next Question
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </main>
  );
}
