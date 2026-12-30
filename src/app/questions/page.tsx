'use client';

import { Suspense, useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useMounted } from '@/hooks/useMounted';
import { getQuestions, getMicrocomputerQuestions, isBackendOffline, type Question } from '@/lib/dataLoader';
import {
  getProgress,
  recordQuestionAttempt,
  syncProgressToRemote,
  PROGRESS_UPDATED_EVENT,
  type ProgressState,
} from '@/lib/progressManager';
import { useAuth } from '@/components/AuthProvider';
import { shuffleArray } from '@/lib/utils';
import { toSafeImageUrl } from '@/lib/sanitizeUrl';
import SafeMarkdown from '@/components/ui/SafeMarkdown';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  ChevronLeft,
  ChevronRight,
  Zap,
  Shuffle,
  Check,
  X as XIcon,
  RotateCcw,
  Filter,
  WifiOff,
} from 'lucide-react';
import { BACK_LINK_CLASSES, DIFFICULTY_COLORS } from '@/lib/constants/exam';

type PracticeMode = 'all' | 'unanswered' | 'missed';
type QuestionTrack = 'exit' | 'microcomputer';

function PracticeContent() {
  const mounted = useMounted();
  const searchParams = useSearchParams();
  const initialTopic = searchParams.get('topic') || 'all';
  const initialTrack: QuestionTrack =
    searchParams.get('track') === 'microcomputer' ? 'microcomputer' : 'exit';
  const { user } = useAuth();

  const [track, setTrack] = useState<QuestionTrack>(initialTrack);
  const [exitQuestions, setExitQuestions] = useState<Question[]>([]);
  const [microQuestions, setMicroQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);
  const [progress, setProgress] = useState<ProgressState | null>(null);

  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('all');
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);

  useEffect(() => {
    setTrack(initialTrack);
    setSelectedSource('all');
    setSelectedTopic(initialTrack === 'microcomputer' ? 'all' : initialTopic);
    setCurrentIndex(0);
    setSelectedChoice(null);
  }, [initialTrack, initialTopic]);

  useEffect(() => {
    const syncLocal = () => setProgress(getProgress());
    syncLocal();
    window.addEventListener(PROGRESS_UPDATED_EVENT, syncLocal);
    return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, syncLocal);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([getQuestions(), getMicrocomputerQuestions()]).then(([qs, mqs]) => {
      setExitQuestions(qs);
      setMicroQuestions(mqs);
      setOfflineMode(isBackendOffline());
      setLoading(false);
    });
  }, []);

  const questions = track === 'microcomputer' ? microQuestions : exitQuestions;

  const topics = useMemo(
    () => Array.from(new Set(questions.map(q => q.topic))).sort(),
    [questions],
  );
  const sources = useMemo(
    () => Array.from(new Set(questions.map(q => q.source))).sort(),
    [questions],
  );

  const missedCount = useMemo(
    () =>
      questions.filter(
        q => progress?.answeredQuestions[q.id] && !progress?.correctAnswers[q.id],
      ).length,
    [questions, progress],
  );

  const filteredQuestions = useMemo(() => {
    let list = questions.filter(q => {
      if (selectedTopic !== 'all' && q.topic !== selectedTopic) return false;
      if (selectedDifficulty !== 'all' && q.difficulty !== selectedDifficulty) return false;
      if (selectedSource !== 'all' && q.source !== selectedSource) return false;
      if (practiceMode === 'unanswered' && progress?.answeredQuestions[q.id]) return false;
      if (
        practiceMode === 'missed' &&
        (!progress?.answeredQuestions[q.id] || progress?.correctAnswers[q.id])
      ) {
        return false;
      }
      return true;
    });

    if (shuffledOrder) {
      const rank = new Map(shuffledOrder.map((id, idx) => [id, idx]));
      list = [...list].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
    }

    return list;
  }, [
    questions,
    selectedTopic,
    selectedDifficulty,
    selectedSource,
    practiceMode,
    progress,
    shuffledOrder,
  ]);

  const safeIndex = Math.min(currentIndex, Math.max(0, filteredQuestions.length - 1));
  const currentQuestion = filteredQuestions[safeIndex];

  const handleSelectOption = useCallback(
    (option: string) => {
      if (!currentQuestion || selectedChoice !== null) return;
      setSelectedChoice(option);
      const isCorrect = option === currentQuestion.answer;
      const updated = recordQuestionAttempt(currentQuestion.id, isCorrect, currentQuestion.topic);
      setProgress(updated);
      if (user) syncProgressToRemote(user.id);
    },
    [currentQuestion, selectedChoice, user],
  );

  const goToIndex = useCallback((nextIdx: number) => {
    setCurrentIndex(nextIdx);
    setSelectedChoice(null);
  }, []);

  // Keyboard shortcuts: 1-4 / A-D to answer, Left/Right arrows to step
  useEffect(() => {
    if (!currentQuestion) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToIndex(Math.min(filteredQuestions.length - 1, safeIndex + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToIndex(Math.max(0, safeIndex - 1));
      } else if (
        selectedChoice === null &&
        currentQuestion.type !== 'define' &&
        currentQuestion.options.length > 0
      ) {
        if (currentQuestion.type === 'true_false') {
          if (e.key === '1' || e.key === 't' || e.key === 'T') {
            e.preventDefault();
            handleSelectOption('True');
          } else if (e.key === '2' || e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            handleSelectOption('False');
          }
          return;
        }
        const idxMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          A: 0,
          b: 1,
          B: 1,
          c: 2,
          C: 2,
          d: 3,
          D: 3,
        };
        const optIdx = idxMap[e.key];
        if (optIdx !== undefined && currentQuestion.options[optIdx]) {
          e.preventDefault();
          handleSelectOption(currentQuestion.options[optIdx]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentQuestion, selectedChoice, safeIndex, filteredQuestions.length, goToIndex, handleSelectOption]);

  const handleShuffle = () => {
    const ids = shuffleArray(filteredQuestions.map(q => q.id));
    setShuffledOrder(ids);
    goToIndex(0);
  };

  const resetFilters = () => {
    setSelectedTopic('all');
    setSelectedDifficulty('all');
    setSelectedSource('all');
    setPracticeMode('all');
    setShuffledOrder(null);
    goToIndex(0);
  };

  if (!mounted || loading) return <PageSkeleton />;

  const extraImage =
    currentQuestion?.imageUrl && !currentQuestion.question.includes(currentQuestion.imageUrl)
      ? toSafeImageUrl(currentQuestion.imageUrl)
      : null;

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/dashboard" className={BACK_LINK_CLASSES}>
          <ChevronLeft className="w-4 h-4" />
          Return to Dashboard
        </Link>

        <div className="flex items-center gap-3">
          {offlineMode && (
            <span className="inline-flex items-center gap-1.5 text-label-xs text-tertiary bg-tertiary-fixed-dim/20 px-3 py-1 rounded-full">
              <WifiOff className="w-3.5 h-3.5" /> Offline Bank
            </span>
          )}
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-surface-container border border-outline-variant">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-on-surface tabular-nums">
              {(progress?.xp ?? 0).toLocaleString()} XP
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-headline-2xl font-bold text-on-surface tracking-tight">
            Practice &amp; <span className="text-gradient">Mistake Trainer</span>
          </h1>
          <p className="text-body-base text-on-surface-variant mt-1">
            Untimed topic drills with instant explanations and targeted review for missed questions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['all', 'unanswered', 'missed'] as PracticeMode[]).map(mode => (
            <button
              key={mode}
              onClick={() => {
                setPracticeMode(mode);
                goToIndex(0);
              }}
              className={`px-3.5 py-2 rounded-xl text-label-xs font-bold transition-all border ${
                practiceMode === mode
                  ? 'bg-primary text-on-primary border-primary shadow-sm'
                  : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:text-on-surface'
              }`}
            >
              {mode === 'all'
                ? 'All Questions'
                : mode === 'unanswered'
                  ? 'Unanswered'
                  : `Missed (${missedCount})`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'exit' as const, label: `Exit Exam Bank (${exitQuestions.length})` },
            { key: 'microcomputer' as const, label: `Microcomputer & Interfacing (${microQuestions.length})` },
          ]
        ).map(item => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setTrack(item.key);
              setSelectedTopic('all');
              setSelectedSource('all');
              setSelectedDifficulty('all');
              setPracticeMode('all');
              setShuffledOrder(null);
              goToIndex(0);
            }}
            className={`px-4 py-2 rounded-xl text-label-xs font-bold border transition-all ${
              track === item.key
                ? 'bg-primary-container text-on-primary-container border-primary/40'
                : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:text-on-surface'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
        <div>
          <label className="label-text flex items-center gap-1.5" htmlFor="practice-topic">
            <Filter className="w-3.5 h-3.5" /> Topic
          </label>
          <select
            id="practice-topic"
            value={selectedTopic}
            onChange={e => {
              setSelectedTopic(e.target.value);
              goToIndex(0);
            }}
            className="input-field text-label-sm"
          >
            <option value="all">All Topics ({topics.length})</option>
            {topics.map(t => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-text" htmlFor="practice-difficulty">
            Difficulty
          </label>
          <select
            id="practice-difficulty"
            value={selectedDifficulty}
            onChange={e => {
              setSelectedDifficulty(e.target.value);
              goToIndex(0);
            }}
            className="input-field text-label-sm"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div>
          <label className="label-text" htmlFor="practice-source">
            Exam Source
          </label>
          <select
            id="practice-source"
            value={selectedSource}
            onChange={e => {
              setSelectedSource(e.target.value);
              goToIndex(0);
            }}
            className="input-field text-label-sm"
          >
            <option value="all">All Sources</option>
            {sources.map(s => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleShuffle}
            disabled={filteredQuestions.length < 2}
            className="btn-secondary flex-1 inline-flex items-center justify-center gap-2 text-label-sm disabled:opacity-50"
          >
            <Shuffle className="w-4 h-4" />
            Shuffle
          </button>
          <button
            onClick={resetFilters}
            title="Reset filters"
            aria-label="Reset filters"
            className="btn-ghost px-3 border border-outline-variant"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Question Card */}
      {currentQuestion ? (
        <div className="card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-outline-variant">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="bg-primary-container text-on-primary-container px-3 py-1 rounded-full text-label-xs font-bold">
                {safeIndex + 1} / {filteredQuestions.length}
              </span>
              <span className={DIFFICULTY_COLORS[currentQuestion.difficulty] || 'badge-medium'}>
                {currentQuestion.difficulty}
              </span>
              <span className="badge-source">{currentQuestion.topic}</span>
            </div>
            <span className="text-label-xs text-on-surface-variant">{currentQuestion.source}</span>
          </div>

          <div className="text-body-lg text-on-surface prose prose-base max-w-none prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary">
            <SafeMarkdown
              content={currentQuestion.question}
              imgClassName="max-w-full sm:max-w-md h-auto rounded-xl mx-auto my-4 border border-outline-variant"
              imgAltFallback="Question diagram"
            />
            {extraImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={extraImage}
                alt="Question diagram"
                className="max-w-full sm:max-w-md h-auto rounded-xl mx-auto my-4 border border-outline-variant"
              />
            )}
          </div>

          {currentQuestion.type === 'define' || currentQuestion.options.length === 0 ? (
            <div className="space-y-3">
              {selectedChoice === null ? (
                <button
                  type="button"
                  onClick={() => setSelectedChoice('revealed')}
                  className="btn-secondary w-full py-3 text-label-sm font-bold"
                >
                  Reveal Model Definition &amp; Explanation
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {currentQuestion.options.map((option, idx) => {
                const revealed = selectedChoice !== null;
                const isSelected = selectedChoice === option;
                const isCorrect = option === currentQuestion.answer;

                let btnClass =
                  'flex items-center gap-4 p-4 rounded-xl border text-left transition-all ';
                let circleClass =
                  'w-7 h-7 rounded-full border-2 flex items-center justify-center text-label-xs font-bold shrink-0 ';

                if (revealed) {
                  if (isCorrect) {
                    btnClass += 'border-secondary bg-secondary-fixed-dim/15';
                    circleClass += 'border-secondary bg-secondary text-on-secondary';
                  } else if (isSelected) {
                    btnClass += 'border-error bg-error-container/20';
                    circleClass += 'border-error bg-error text-on-error';
                  } else {
                    btnClass += 'border-outline-variant bg-surface-container-lowest opacity-60';
                    circleClass += 'border-outline text-on-surface-variant';
                  }
                } else {
                  btnClass +=
                    'border-outline-variant bg-surface-container-lowest hover:border-primary hover:shadow-sm cursor-pointer';
                  circleClass += 'border-outline text-on-surface-variant';
                }

                return (
                  <button
                    key={idx}
                    onClick={() => handleSelectOption(option)}
                    disabled={revealed}
                    className={btnClass}
                  >
                    <div className={circleClass}>
                      {revealed && isCorrect ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : revealed && isSelected && !isCorrect ? (
                        <XIcon className="w-3.5 h-3.5" />
                      ) : currentQuestion.type === 'true_false' ? (
                        option[0]
                      ) : (
                        String.fromCharCode(65 + idx)
                      )}
                    </div>
                    <span className="text-body-base text-on-surface">
                      {currentQuestion.type === 'true_false'
                        ? option
                        : option.replace(/^[A-Z]\)\s?/, '')}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {selectedChoice !== null && (
            <div className="p-5 rounded-xl bg-primary-container/20 border border-primary/20 space-y-2 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="text-label-xs font-bold text-primary uppercase tracking-wider">
                  {currentQuestion.type === 'define' || currentQuestion.options.length === 0
                    ? 'Model Definition & Explanation'
                    : selectedChoice === currentQuestion.answer
                      ? 'Correct!'
                      : 'Explanation'}
                </span>
                {currentQuestion.type !== 'define' && currentQuestion.options.length > 0 && (
                  <span className="text-label-xs font-bold text-secondary">
                    Answer: {currentQuestion.answer}
                  </span>
                )}
              </div>
              <div className="text-body-base text-on-surface-variant prose prose-sm max-w-none prose-p:text-on-surface-variant">
                <SafeMarkdown
                  content={currentQuestion.explanation || `Correct answer: ${currentQuestion.answer}`}
                  imgAltFallback="Explanation diagram"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-outline-variant">
            <button
              onClick={() => goToIndex(Math.max(0, safeIndex - 1))}
              disabled={safeIndex === 0}
              className="btn-secondary inline-flex items-center gap-2 text-label-sm disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" /> Previous
            </button>
            <button
              onClick={() => goToIndex(Math.min(filteredQuestions.length - 1, safeIndex + 1))}
              disabled={safeIndex >= filteredQuestions.length - 1}
              className="btn-primary inline-flex items-center gap-2 text-label-sm disabled:opacity-40"
            >
              Next Question <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="card p-12 text-center space-y-4">
          <div className="text-4xl">🎯</div>
          <h2 className="text-headline-xl-mobile font-bold text-on-surface">
            {practiceMode === 'missed'
              ? 'No missed questions to review!'
              : 'No questions match these filters'}
          </h2>
          <p className="text-body-base text-on-surface-variant max-w-md mx-auto">
            {practiceMode === 'missed'
              ? 'Great job — switch back to All Questions or take a timed mock exam to keep testing yourself.'
              : 'Try clearing one of your filters to see matching questions.'}
          </p>
          <button onClick={resetFilters} className="btn-primary">
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PracticeContent />
    </Suspense>
  );
}
