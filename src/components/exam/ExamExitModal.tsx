'use client';

import { useEffect } from 'react';
import { Pause, Play, Trash2, Clock, CheckCircle2 } from 'lucide-react';

interface ExamExitModalProps {
  examTitle: string;
  answeredCount: number;
  totalCount: number;
  timeLeft: number | null;
  formatTime: (seconds: number) => string;
  onResume: () => void;
  onPause: () => void;
  onCancel: () => void;
}

export default function ExamExitModal({
  examTitle,
  answeredCount,
  totalCount,
  timeLeft,
  formatTime,
  onResume,
  onPause,
  onCancel,
}: ExamExitModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onResume();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onResume]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-exit-modal-title"
      onClick={onResume}
    >
      <div
        className="card max-w-md w-full p-6 sm:p-8 shadow-ambient-lg border border-outline-variant animate-in zoom-in-95 duration-200 space-y-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-tertiary-fixed-dim/30 text-tertiary flex items-center justify-center mx-auto">
            <Pause className="w-6 h-6" />
          </div>
          <h2 id="exam-exit-modal-title" className="text-headline-xl-mobile font-bold text-on-surface">
            Leaving Exam?
          </h2>
          <p className="text-label-sm text-on-surface-variant">
            Your timer is paused while you decide what to do with{' '}
            <span className="font-semibold text-on-surface">{examTitle}</span>. Saved progress persists across reloads and closed tabs.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-surface-container border border-outline-variant flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
            <div className="min-w-0">
              <div className="text-label-xs text-on-surface-variant">Progress</div>
              <div className="text-label-sm font-bold text-on-surface tabular-nums">
                {answeredCount}/{totalCount}
              </div>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-surface-container border border-outline-variant flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-primary shrink-0" />
            <div className="min-w-0">
              <div className="text-label-xs text-on-surface-variant">Time Left</div>
              <div className="text-label-sm font-bold text-on-surface tabular-nums font-mono">
                {timeLeft !== null ? formatTime(timeLeft) : '--:--'}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="btn-primary w-full inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" />
            Resume Exam
          </button>
          <button
            type="button"
            onClick={onPause}
            className="btn-secondary w-full inline-flex items-center justify-center gap-2"
          >
            <Pause className="w-4 h-4" />
            Pause &amp; Save Progress
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full py-2.5 px-4 rounded-lg border border-error/30 bg-error-container/20 text-error hover:bg-error-container/40 transition-colors text-label-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            Abort Exam &amp; Discard
          </button>
        </div>
      </div>
    </div>
  );
}
