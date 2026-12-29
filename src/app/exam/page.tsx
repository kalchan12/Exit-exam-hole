'use client';

import { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import { useMounted } from '@/hooks/useMounted';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  filterExamQuestions,
  getQuestions,
  type Question,
  invalidateQuestionsCache,
  DEPARTMENT_SOURCES,
  isBackendOffline,
} from '@/lib/dataLoader';
import {
  getLocalDateKey,
  getProgress,
  recordExamSubmission,
  syncProgressToRemote,
  PROGRESS_UPDATED_EVENT,
  type ProgressState,
} from '@/lib/progressManager';
import { getDailyChallenge } from '@/lib/gamification';
import { useAuth } from '@/components/AuthProvider';
import { useExamFocus } from '@/components/ClientLayout';
import { isAdmin } from '@/lib/rbac';
import { deleteTopicQuestions } from '@/lib/supabaseLoader';
import ExamDisclaimerModal from '@/components/exam/ExamDisclaimerModal';
import ExamExitModal from '@/components/exam/ExamExitModal';
import ExamResultsView from '@/components/exam/ExamResultsView';
import ExamNavigator from '@/components/exam/ExamNavigator';
import ExamQuestionPanel from '@/components/exam/ExamQuestionPanel';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  Search,
  Timer,
  X,
  X as XIcon,
  ChevronLeft,
  BookOpen,
  Zap,
  Flame,
  FileText,
  WifiOff,
  RefreshCw,
  LayoutGrid,
  PauseCircle,
} from 'lucide-react';
import {
  topicMeta,
  defaultMeta,
  getExamDurationSeconds,
  TIMER_WARNING_SECONDS,
  TIMER_URGENT_SECONDS,
  BACK_LINK_CLASSES,
} from '@/lib/constants/exam';
import { PINNED_DEPARTMENTS } from '@/lib/constants/game';

interface StoredExamSession {
  userAnswers: Record<string, string>;
  visitedIds: string[];
  flaggedIds?: string[];
  currentIndex: number;
  timeLeft: number | null;
  endsAt?: number | null;
  isDisclaimerAccepted: boolean;
  isFinished: boolean;
  isReviewMode: boolean;
  isPaused?: boolean;
  savedAt?: number;
  quizScore: { correct: number; total: number };
  lastEarnedXp?: number | null;
}

interface PausedSessionSummary {
  answeredCount: number;
  timeLeft: number | null;
}

function getExamIdentifier(examKey: string): string {
  return examKey === 'Daily Challenge' ? `Daily Challenge:${getLocalDateKey()}` : examKey;
}

function getSessionKey(examKey: string): string {
  return `cs_exam_session_${getExamIdentifier(examKey)}`;
}

function readPausedSessions(examKeys: string[]): Record<string, PausedSessionSummary> {
  if (typeof window === 'undefined') return {};
  const map: Record<string, PausedSessionSummary> = {};
  for (const key of examKeys) {
    try {
      const raw = sessionStorage.getItem(getSessionKey(key));
      if (!raw) continue;
      const parsed = JSON.parse(raw) as StoredExamSession;
      if (parsed.isDisclaimerAccepted && !parsed.isFinished && !parsed.isReviewMode) {
        const computedTimeLeft =
          parsed.isPaused || !parsed.endsAt
            ? (parsed.timeLeft ?? null)
            : Math.max(0, Math.ceil((parsed.endsAt - Date.now()) / 1000));
        map[key] = {
          answeredCount: Object.keys(parsed.userAnswers || {}).length,
          timeLeft: computedTimeLeft,
        };
      }
    } catch {
      /* ignore corrupt session state */
    }
  }
  return map;
}

function ExamContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const department = searchParams.get('department') || null;
  const mode = searchParams.get('mode') || null;
  const examFromUrl =
    mode === 'daily'
      ? 'Daily Challenge'
      : searchParams.get('exam') || searchParams.get('topic') || null;
  const { user, profile } = useAuth();
  const { setExamActive } = useExamFocus();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(examFromUrl);
  const [currentIndex, setCurrentIndex] = useState(0);
  const mounted = useMounted();
  const [progressState, setProgressState] = useState<ProgressState | null>(null);
  const [isFinished, setIsFinished] = useState(false);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [visitedIds, setVisitedIds] = useState<Set<string>>(new Set());
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [mobileNavigatorOpen, setMobileNavigatorOpen] = useState(false);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [pausedSessions, setPausedSessions] = useState<Record<string, PausedSessionSummary>>({});
  const [lastEarnedXp, setLastEarnedXp] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState({ correct: 0, total: 0 });
  const [isDisclaimerAccepted, setIsDisclaimerAccepted] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showComingSoonDepts, setShowComingSoonDepts] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const endsAtRef = useRef<number | null>(null);
  const restoredKeyRef = useRef<string | null>(null);
  const skipPersistRef = useRef(false);

  const isExamFocusActive = Boolean(selectedCategory && isDisclaimerAccepted && !isFinished);

  // Hide sidebar, mobile navbar, and guest upsell modal while inside an active exam session
  useEffect(() => {
    setExamActive(isExamFocusActive);
  }, [isExamFocusActive, setExamActive]);

  // Restore app chrome when leaving the exam page
  useEffect(() => {
    return () => {
      setExamActive(false);
    };
  }, [setExamActive]);

  // Sync URL -> state on Back/Forward navigation
  useEffect(() => {
    setSelectedCategory(examFromUrl);
    if (!examFromUrl) {
      setIsFinished(false);
      setIsReviewMode(false);
      setIsDisclaimerAccepted(false);
      setIsExitModalOpen(false);
      setTimeLeft(null);
      endsAtRef.current = null;
      restoredKeyRef.current = null;
    }
  }, [examFromUrl]);

  // Refresh paused-session badges after mount or when returning to the exam list
  useEffect(() => {
    if (!mounted || selectedCategory || topics.length === 0) return;
    setPausedSessions(readPausedSessions([...topics, 'Daily Challenge']));
  }, [mounted, selectedCategory, topics]);

  // Hydrate progress after mount & subscribe to live updates
  useEffect(() => {
    const syncLocal = () => setProgressState(getProgress());
    syncLocal();
    window.addEventListener(PROGRESS_UPDATED_EVENT, syncLocal);
    return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, syncLocal);
  }, []);

  const sortedDeptEntries = useMemo(() => {
    return Object.entries(DEPARTMENT_SOURCES).sort(([a], [b]) => {
      const aPinned = PINNED_DEPARTMENTS.includes(a);
      const bPinned = PINNED_DEPARTMENTS.includes(b);
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      return a.localeCompare(b);
    });
  }, []);

  const filteredDeptEntries = useMemo(() => {
    if (!searchQuery) return sortedDeptEntries;
    return sortedDeptEntries.filter(([dept]) =>
      dept.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [sortedDeptEntries, searchQuery]);

  const loadData = useCallback(async (forceRetry = false) => {
    setLoadingData(true);
    if (forceRetry) invalidateQuestionsCache();
    const allQs = await getQuestions();
    const examQs = filterExamQuestions(allQs);
    setQuestions(examQs);
    setOfflineMode(isBackendOffline());

    const sourceSet = new Set(examQs.map(q => q.source));
    setTopics(Array.from(sourceSet).sort());
    setLoadingData(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Precompute counts by source in O(Q)
  const countsBySource = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of questions) {
      map.set(q.source, (map.get(q.source) || 0) + 1);
    }
    return map;
  }, [questions]);

  const handleDeleteTopic = async (e: React.MouseEvent, topic: string) => {
    e.stopPropagation();
    if (
      !confirm(
        `Are you sure you want to delete the entire "${topic}" exam? This will remove all its questions from the database.`,
      )
    ) {
      return;
    }

    try {
      const success = await deleteTopicQuestions(topic);
      if (success) {
        await loadData(true);
      } else {
        alert('Failed to delete questions from Supabase.');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting topic.');
    }
  };

  const filteredQuestions = useMemo(() => {
    if (!selectedCategory) return [];
    if (selectedCategory === 'Daily Challenge') {
      const indices = getDailyChallenge(questions.length);
      return indices.map(i => questions[i]).filter(Boolean);
    }
    if (selectedCategory === 'all') return questions;
    return questions.filter(q => q.source === selectedCategory);
  }, [questions, selectedCategory]);

  // Restore sessionStorage state when entering an exam
  useEffect(() => {
    if (!selectedCategory || filteredQuestions.length === 0) return;
    if (restoredKeyRef.current === selectedCategory) return;
    restoredKeyRef.current = selectedCategory;
    skipPersistRef.current = false;

    try {
      const raw = sessionStorage.getItem(getSessionKey(selectedCategory));
      if (raw) {
        const parsed = JSON.parse(raw) as StoredExamSession;
        setUserAnswers(parsed.userAnswers || {});
        setVisitedIds(new Set(parsed.visitedIds || []));
        setFlaggedIds(new Set(parsed.flaggedIds || []));
        setCurrentIndex(
          Math.min(parsed.currentIndex || 0, Math.max(0, filteredQuestions.length - 1)),
        );
        const restoredTimeLeft =
          parsed.endsAt && !parsed.isPaused && !parsed.isFinished && !parsed.isReviewMode
            ? Math.max(0, Math.ceil((parsed.endsAt - Date.now()) / 1000))
            : (parsed.timeLeft ?? null);
        // If paused, clear endsAtRef so the timer effect resumes from the exact frozen timeLeft
        endsAtRef.current = parsed.isPaused ? null : (parsed.endsAt ?? null);
        setTimeLeft(restoredTimeLeft);
        setIsDisclaimerAccepted(Boolean(parsed.isDisclaimerAccepted));
        setIsFinished(Boolean(parsed.isFinished));
        setIsReviewMode(Boolean(parsed.isReviewMode));
        setIsExitModalOpen(false);
        setQuizScore(parsed.quizScore || { correct: 0, total: filteredQuestions.length });
        setLastEarnedXp(parsed.lastEarnedXp ?? null);
        return;
      }
    } catch {
      /* ignore corrupt session state */
    }

    setUserAnswers({});
    setVisitedIds(new Set());
    setFlaggedIds(new Set());
    setLastEarnedXp(null);
    setCurrentIndex(0);
    setTimeLeft(null);
    endsAtRef.current = null;
    setIsFinished(false);
    setIsReviewMode(false);
    setIsExitModalOpen(false);
    setQuizScore({ correct: 0, total: 0 });
    setIsDisclaimerAccepted(false);
  }, [selectedCategory, filteredQuestions.length]);

  // Persist exam session to sessionStorage while active
  useEffect(() => {
    if (!selectedCategory || !isDisclaimerAccepted || skipPersistRef.current) return;
    try {
      const payload: StoredExamSession = {
        userAnswers,
        visitedIds: Array.from(visitedIds),
        flaggedIds: Array.from(flaggedIds),
        currentIndex,
        timeLeft,
        endsAt: isExitModalOpen ? null : endsAtRef.current,
        isDisclaimerAccepted,
        isFinished,
        isReviewMode,
        isPaused: isExitModalOpen,
        savedAt: Date.now(),
        quizScore,
        lastEarnedXp,
      };
      sessionStorage.setItem(getSessionKey(selectedCategory), JSON.stringify(payload));
    } catch {
      /* ignore storage errors */
    }
  }, [
    selectedCategory,
    userAnswers,
    visitedIds,
    flaggedIds,
    currentIndex,
    timeLeft,
    isDisclaimerAccepted,
    isFinished,
    isReviewMode,
    isExitModalOpen,
    quizScore,
    lastEarnedXp,
  ]);

  const currentQuestion = filteredQuestions[currentIndex];

  // Track visited questions for Skipped indicator
  useEffect(() => {
    if (!currentQuestion || !isDisclaimerAccepted || isFinished || isReviewMode) return;
    setVisitedIds(prev => {
      if (prev.has(currentQuestion.id)) return prev;
      const next = new Set(prev);
      next.add(currentQuestion.id);
      return next;
    });
  }, [currentQuestion, isDisclaimerAccepted, isFinished, isReviewMode]);

  const handleSelectAnswer = useCallback(
    (answer: string) => {
      if (isReviewMode || !currentQuestion) return;
      setUserAnswers(prev => ({ ...prev, [currentQuestion.id]: answer }));
    },
    [currentQuestion, isReviewMode],
  );

  const handleFinish = useCallback(() => {
    if (isFinished || isReviewMode || filteredQuestions.length === 0) return;

    const entries: Array<{ id: string; isCorrect: boolean; topic: string }> = [];
    let correct = 0;
    filteredQuestions.forEach(q => {
      const selected = userAnswers[q.id];
      if (selected !== undefined) {
        const isCorrect = selected === q.answer;
        if (isCorrect) correct++;
        entries.push({ id: q.id, isCorrect, topic: q.topic });
      }
    });

    if (entries.length > 0) {
      const beforeXp = getProgress().xp;
      const examId = selectedCategory ? getExamIdentifier(selectedCategory) : undefined;
      const updated = recordExamSubmission(entries, correct, filteredQuestions.length, examId);
      setProgressState(updated);
      setLastEarnedXp(Math.max(0, updated.xp - beforeXp));
      if (user) syncProgressToRemote(user.id);
    } else {
      setLastEarnedXp(0);
    }

    endsAtRef.current = null;
    setQuizScore({ correct, total: filteredQuestions.length });
    setIsFinished(true);
    setExamActive(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [isFinished, isReviewMode, filteredQuestions, userAnswers, user, selectedCategory, setExamActive]);

  const formatTime = (seconds: number): string => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Start / resume wall-clock countdown only during active unpaused live exam
  useEffect(() => {
    if (
      !isDisclaimerAccepted ||
      isFinished ||
      isReviewMode ||
      isExitModalOpen ||
      filteredQuestions.length === 0
    ) {
      return;
    }

    if (endsAtRef.current === null) {
      const initialSeconds =
        timeLeft !== null
          ? timeLeft
          : getExamDurationSeconds(filteredQuestions.length, selectedCategory);
      endsAtRef.current = Date.now() + initialSeconds * 1000;
      setTimeLeft(initialSeconds);
    }

    timerRef.current = setInterval(() => {
      if (endsAtRef.current === null) return;
      const remaining = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDisclaimerAccepted, isFinished, isReviewMode, isExitModalOpen, filteredQuestions.length]);

  useEffect(() => {
    if (timeLeft === 0 && !isFinished && !isReviewMode && !isExitModalOpen) {
      handleFinish();
    }
  }, [timeLeft, isFinished, isReviewMode, isExitModalOpen, handleFinish]);

  const handleNext = useCallback(() => {
    if (currentIndex < filteredQuestions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    }
  }, [currentIndex, filteredQuestions.length]);

  const handlePrevious = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  }, [currentIndex]);

  const toggleFlagCurrent = useCallback(() => {
    if (!currentQuestion || isReviewMode) return;
    setFlaggedIds(prev => {
      const next = new Set(prev);
      if (next.has(currentQuestion.id)) next.delete(currentQuestion.id);
      else next.add(currentQuestion.id);
      return next;
    });
  }, [currentQuestion, isReviewMode]);

  const navigateBackToList = useCallback(() => {
    if (department) {
      router.push(`/exam?department=${encodeURIComponent(department)}`);
    } else {
      router.push('/exam');
    }
  }, [department, router]);

  const stopTimerAndFreeze = useCallback((): number | null => {
    const remaining =
      endsAtRef.current !== null
        ? Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000))
        : timeLeft;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    endsAtRef.current = null;
    setTimeLeft(remaining);
    return remaining;
  }, [timeLeft]);

  const handleRequestExit = useCallback(() => {
    if (isReviewMode) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      skipPersistRef.current = true;
      if (selectedCategory) {
        try {
          sessionStorage.removeItem(getSessionKey(selectedCategory));
        } catch {
          /* ignore */
        }
      }
      endsAtRef.current = null;
      setTimeLeft(null);
      setExamActive(false);
      setSelectedCategory(null);
      navigateBackToList();
      return;
    }

    stopTimerAndFreeze();
    setMobileNavigatorOpen(false);
    setIsExitModalOpen(true);
  }, [isReviewMode, selectedCategory, setExamActive, navigateBackToList, stopTimerAndFreeze]);

  const handleResumeFromExitModal = useCallback(() => {
    setIsExitModalOpen(false);
  }, []);

  const handlePauseAndExit = useCallback(() => {
    const frozenTimeLeft = stopTimerAndFreeze();
    skipPersistRef.current = true;
    if (selectedCategory) {
      try {
        const payload: StoredExamSession = {
          userAnswers,
          visitedIds: Array.from(visitedIds),
          flaggedIds: Array.from(flaggedIds),
          currentIndex,
          timeLeft: frozenTimeLeft,
          endsAt: null,
          isDisclaimerAccepted: true,
          isFinished: false,
          isReviewMode: false,
          isPaused: true,
          savedAt: Date.now(),
          quizScore,
          lastEarnedXp,
        };
        sessionStorage.setItem(getSessionKey(selectedCategory), JSON.stringify(payload));
      } catch {
        /* ignore storage errors */
      }
      setPausedSessions(prev => ({
        ...prev,
        [selectedCategory]: {
          answeredCount: Object.keys(userAnswers).length,
          timeLeft: frozenTimeLeft,
        },
      }));
    }
    setIsExitModalOpen(false);
    setExamActive(false);
    restoredKeyRef.current = null;
    setSelectedCategory(null);
    navigateBackToList();
  }, [
    stopTimerAndFreeze,
    selectedCategory,
    userAnswers,
    visitedIds,
    flaggedIds,
    currentIndex,
    quizScore,
    lastEarnedXp,
    setExamActive,
    navigateBackToList,
  ]);

  const handleCancelAndDiscard = useCallback(() => {
    stopTimerAndFreeze();
    skipPersistRef.current = true;
    if (selectedCategory) {
      try {
        sessionStorage.removeItem(getSessionKey(selectedCategory));
      } catch {
        /* ignore */
      }
      setPausedSessions(prev => {
        if (!(selectedCategory in prev)) return prev;
        const next = { ...prev };
        delete next[selectedCategory];
        return next;
      });
    }
    setIsExitModalOpen(false);
    setMobileNavigatorOpen(false);
    setCurrentIndex(0);
    setUserAnswers({});
    setVisitedIds(new Set());
    setFlaggedIds(new Set());
    setLastEarnedXp(null);
    setIsFinished(false);
    setIsReviewMode(false);
    setQuizScore({ correct: 0, total: 0 });
    setTimeLeft(null);
    setIsDisclaimerAccepted(false);
    setExamActive(false);
    restoredKeyRef.current = null;
    setSelectedCategory(null);
    navigateBackToList();
  }, [stopTimerAndFreeze, selectedCategory, setExamActive, navigateBackToList]);

  // Keyboard shortcuts during live & review exam modes (1-4 / A-D, Left/Right, F to flag, Esc to pause)
  useEffect(() => {
    if (
      !selectedCategory ||
      !isDisclaimerAccepted ||
      isFinished ||
      isExitModalOpen ||
      !currentQuestion
    ) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Escape' && !isReviewMode && !mobileNavigatorOpen) {
        e.preventDefault();
        handleRequestExit();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevious();
      } else if ((e.key === 'f' || e.key === 'F') && !isReviewMode) {
        e.preventDefault();
        toggleFlagCurrent();
      } else if (!isReviewMode) {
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
        const optIndex = idxMap[e.key];
        if (optIndex !== undefined && currentQuestion.options[optIndex]) {
          e.preventDefault();
          handleSelectAnswer(currentQuestion.options[optIndex]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedCategory,
    isDisclaimerAccepted,
    isFinished,
    isReviewMode,
    isExitModalOpen,
    mobileNavigatorOpen,
    currentQuestion,
    handleRequestExit,
    handleNext,
    handlePrevious,
    toggleFlagCurrent,
    handleSelectAnswer,
  ]);

  const clearCurrentSession = useCallback(() => {
    if (selectedCategory) {
      try {
        sessionStorage.removeItem(getSessionKey(selectedCategory));
      } catch {
        /* ignore */
      }
    }
  }, [selectedCategory]);

  const resetExam = () => {
    clearCurrentSession();
    setCurrentIndex(0);
    setUserAnswers({});
    setVisitedIds(new Set());
    setFlaggedIds(new Set());
    setLastEarnedXp(null);
    setMobileNavigatorOpen(false);
    setIsFinished(false);
    setIsReviewMode(false);
    setQuizScore({ correct: 0, total: 0 });
    setTimeLeft(null);
    endsAtRef.current = null;
    setIsDisclaimerAccepted(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const getHumorMessage = (percentage: number) => {
    if (percentage === 100) return 'Flawless run! Complete mastery of every question in this set.';
    if (percentage >= 90) return 'Outstanding score — well above the exit exam benchmark.';
    if (percentage >= 80) return 'Strong performance! Review the few missed explanations to lock in 90%+.';
    if (percentage >= 70) return 'Solid pass — keep drilling weak topics in Practice Mode.';
    if (percentage >= 50) return 'Passing score! Target your lowest topics to build a wider safety margin.';
    if (percentage >= 30) return 'Close — review the incorrect explanations below and drill those topics.';
    return 'Great diagnostic run! Study the topic notes and retake once you review your mistakes.';
  };

  const progress = progressState || { xp: 0, streak: 0 };

  if (!mounted || loadingData) return <PageSkeleton />;

  // --- DEPARTMENT LISTING ---
  if (!department && !selectedCategory) {
    return (
      <div className="space-y-6 py-4">
        <Link href="/dashboard" className={BACK_LINK_CLASSES}>
          <ChevronLeft className="w-4 h-4" />
          Return to Dashboard
        </Link>

        {offlineMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-tertiary-fixed-dim/20 border border-tertiary/30 text-on-surface text-label-sm">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-tertiary shrink-0" />
              <span>Cloud sync is paused/offline — practicing with local curated exam sets.</span>
            </div>
            <button
              onClick={() => loadData(true)}
              className="inline-flex items-center gap-1.5 text-label-xs font-bold text-primary hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry Cloud
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-start gap-6">
          <div className="flex-1">
            <h1 className="text-headline-2xl font-bold text-on-surface">Exit Exam</h1>
            <p className="text-body-base text-on-surface-variant mt-1">
              Select your department to access authentic past-year exit exam questions, timed to build your competitive edge.
            </p>
          </div>
          <div className="card bg-surface-container/60 backdrop-blur-sm p-4 shrink-0 flex items-center gap-5 min-w-[240px] self-start">
            <div className="text-center flex-1">
              <div className="flex items-center justify-center gap-1.5">
                <Zap className="w-4 h-4 text-primary" />
                <span className="text-headline-xl-mobile font-bold text-on-surface tabular-nums">
                  {progress.xp.toLocaleString()}
                </span>
              </div>
              <div className="text-label-xs text-on-surface-variant font-medium mt-0.5">XP</div>
            </div>
            <div className="w-px h-10 bg-outline-variant/50" />
            <div className="text-center flex-1">
              <div className="flex items-center justify-center gap-1.5">
                <Flame className="w-4 h-4 text-secondary" />
                <span className="text-headline-xl-mobile font-bold text-on-surface tabular-nums">
                  {progress.streak}
                </span>
              </div>
              <div className="text-label-xs text-on-surface-variant font-medium mt-0.5">Day Streak</div>
            </div>
            <div className="w-px h-10 bg-outline-variant/50" />
            <div className="text-center flex-1">
              <div className="flex items-center justify-center gap-1.5">
                <FileText className="w-4 h-4 text-tertiary" />
                <span className="text-headline-xl-mobile font-bold text-on-surface tabular-nums">
                  {questions.length.toLocaleString()}
                </span>
              </div>
              <div className="text-label-xs text-on-surface-variant font-medium mt-0.5">Exam Qs</div>
            </div>
          </div>
        </div>

        <div className="relative max-w-2xl mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search departments..."
            aria-label="Search departments"
            className="input-field pl-11 border-outline"
          />
        </div>

        <div className="space-y-6">
          {(() => {
            const deptCards = filteredDeptEntries.map(([dept, sources]) => {
              const count = sources.reduce((sum, src) => sum + (countsBySource.get(src) || 0), 0);
              return { dept, sources, count };
            });
            const availableDepts = deptCards.filter(d => d.count > 0);
            const comingSoonDepts = deptCards.filter(d => d.count === 0);

            const renderDeptCard = (
              { dept, sources, count }: { dept: string; sources: string[]; count: number },
              index: number,
            ) => {
              const meta =
                dept === 'Computer Science and Engineering' || dept === 'Computer Science'
                  ? { icon: '💻' }
                  : dept === 'Software Engineering'
                    ? { icon: '🛠️' }
                    : defaultMeta;
              return (
                <button
                  key={dept}
                  onClick={() => router.push(`/exam?department=${encodeURIComponent(dept)}`)}
                  style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
                  className={`card-hover flex flex-col items-start p-6 text-left group animate-in fade-in slide-in-from-bottom-4 ${
                    count === 0 ? 'opacity-75' : ''
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-4">
                    <div className="w-11 h-11 rounded-xl bg-surface-container flex items-center justify-center text-xl group-hover:scale-110 group-hover:bg-primary-container transition-all duration-300">
                      {meta.icon}
                    </div>
                    {count === 0 && (
                      <span className="badge bg-surface-container-highest text-on-surface-variant text-[10px]">
                        Coming Soon
                      </span>
                    )}
                  </div>

                  <span className="block text-headline-xl-mobile font-bold text-on-surface mb-2 group-hover:text-primary transition-colors">
                    {dept}
                  </span>

                  <span className="block text-label-sm text-on-surface-variant flex-1 mb-4">
                    {sources.length} exam set{sources.length !== 1 ? 's' : ''} configured
                  </span>

                  <div className="flex items-center gap-2 mt-auto">
                    <span className="text-sm font-bold text-primary tabular-nums">{count}</span>
                    <span className="text-label-xs text-on-surface-variant">Questions</span>
                  </div>
                </button>
              );
            };

            return (
              <>
                {availableDepts.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-label-xs font-bold uppercase tracking-wider text-primary">
                        Available Question Banks ({availableDepts.length})
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                      {availableDepts.map(renderDeptCard)}
                    </div>
                  </div>
                )}

                {comingSoonDepts.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-label-xs font-bold uppercase tracking-wider text-on-surface-variant">
                        Other Departments ({comingSoonDepts.length})
                      </h2>
                      {!searchQuery && availableDepts.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowComingSoonDepts(prev => !prev)}
                          className="text-label-xs font-semibold text-primary hover:underline"
                        >
                          {showComingSoonDepts ? 'Hide empty departments' : `Show all ${comingSoonDepts.length}`}
                        </button>
                      )}
                    </div>
                    {(searchQuery || availableDepts.length === 0 || showComingSoonDepts) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {comingSoonDepts.map(renderDeptCard)}
                      </div>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {searchQuery && filteredDeptEntries.length === 0 && (
          <div className="text-center py-12">
            <div className="text-4xl mb-4 opacity-40">🔍</div>
            <p className="text-on-surface-variant text-sm">
              No departments matching &quot;{searchQuery}&quot;
            </p>
          </div>
        )}
      </div>
    );
  }

  // --- EXAM SOURCES WITHIN A DEPARTMENT ---
  if (department && !selectedCategory) {
    const sourcesInDept = DEPARTMENT_SOURCES[department] || [];
    const examTopics = topics.filter(t => sourcesInDept.includes(t));
    if (examTopics.length === 0) {
      return (
        <div className="space-y-10 py-4">
          <button onClick={() => router.push('/exam')} className={BACK_LINK_CLASSES}>
            <ChevronLeft className="w-4 h-4" />
            All Departments
          </button>
          <div className="text-center py-20 space-y-3">
            <p className="text-on-surface-variant">No exam sets found for this department.</p>
            {offlineMode && (
              <button onClick={() => loadData(true)} className="btn-secondary text-label-sm">
                Retry Cloud Sync
              </button>
            )}
          </div>
        </div>
      );
    }

    const deptQuestionTotal = sourcesInDept.reduce(
      (sum, src) => sum + (countsBySource.get(src) || 0),
      0,
    );

    return (
      <div className="space-y-6 py-4">
        <button onClick={() => router.push('/exam')} className={BACK_LINK_CLASSES}>
          <ChevronLeft className="w-4 h-4" />
          All Departments
        </button>

        <div>
          <div className="flex items-center gap-4">
            <h1 className="text-headline-2xl font-bold text-on-surface">{department}</h1>
            <span className="flex items-center gap-1.5 text-label-sm text-on-surface-variant">
              <FileText className="w-3.5 h-3.5 text-primary" />
              <span className="font-semibold text-on-surface tabular-nums">
                {deptQuestionTotal.toLocaleString()}
              </span>{' '}
              Exam Qs
            </span>
          </div>
          <p className="text-body-base text-on-surface-variant mt-1">
            Select an exam set below to begin practicing.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {examTopics
            .filter(topic => topic !== 'past_exam')
            .map((topic, index) => {
              const is2017 = topic === 'Exit Exam 2017' || topic === 'Archived Exams';
              const displayDesc = is2017
                ? "Enter the 2017 Vault! This is based on actual materials, but we're still in active review mode."
                : `Official ${topic} certification and exit exam questions provided for academic preparation.`;

              const meta = topicMeta[topic] || defaultMeta;
              const count = countsBySource.get(topic) || 0;
              const pausedInfo = pausedSessions[topic];
              const userIsAdmin = isAdmin(profile ?? user);

              const openExam = () => {
                skipPersistRef.current = false;
                restoredKeyRef.current = null;
                setSelectedCategory(topic);
                setIsDisclaimerAccepted(false);
                router.push(
                  `/exam?department=${encodeURIComponent(department)}&exam=${encodeURIComponent(topic)}`,
                );
              };

              return (
                <div
                  key={topic}
                  style={{ animationDelay: `${index * 40}ms` }}
                  className="card-hover relative flex flex-col text-left group animate-in fade-in slide-in-from-bottom-4"
                >
                  <button
                    type="button"
                    onClick={openExam}
                    className="flex flex-col items-start p-6 text-left w-full flex-1"
                  >
                    <div className="flex items-center justify-between w-full mb-4 gap-2">
                      <div className="w-11 h-11 rounded-xl bg-surface-container flex items-center justify-center text-xl group-hover:scale-110 group-hover:bg-primary-container transition-all duration-300">
                        {is2017 ? '🎓' : meta.icon}
                      </div>
                      {pausedInfo && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-tertiary-fixed-dim/30 border border-tertiary/30 text-tertiary text-[10px] font-bold">
                          <PauseCircle className="w-3 h-3" />
                          Paused
                        </span>
                      )}
                    </div>
                    <span className="block text-headline-xl-mobile font-bold text-on-surface mb-2 group-hover:text-primary transition-colors text-left pr-6">
                      {topic}
                    </span>
                    <span className="block text-label-sm text-on-surface-variant flex-1 mb-4 text-left">
                      {pausedInfo
                        ? `${pausedInfo.answeredCount}/${count} answered${pausedInfo.timeLeft !== null ? ` · ${formatTime(pausedInfo.timeLeft)} left` : ''} — click to resume.`
                        : displayDesc}
                    </span>
                    <div className="flex items-center gap-2 mt-auto">
                      <span className="text-sm font-bold text-primary tabular-nums">{count}</span>
                      <span className="text-label-xs text-on-surface-variant">
                        {pausedInfo ? 'Questions · Resume' : 'Questions'}
                      </span>
                    </div>
                  </button>

                  {userIsAdmin && (
                    <div className="absolute top-3 right-3 z-10 flex gap-2">
                      <button
                        type="button"
                        onClick={e => handleDeleteTopic(e, topic)}
                        className="p-1.5 rounded-lg bg-error-container/30 hover:bg-error-container transition-all cursor-pointer"
                        title="Delete this topic from Supabase"
                        aria-label={`Delete ${topic} from Supabase`}
                      >
                        <XIcon className="w-3.5 h-3.5 text-error" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    );
  }

  // --- DISCLAIMER MODAL ---
  if (!isDisclaimerAccepted) {
    return (
      <ExamDisclaimerModal
        selectedCategory={selectedCategory}
        onAccept={() => {
          setIsDisclaimerAccepted(true);
          setExamActive(true);
        }}
        onGoBack={() => {
          setExamActive(false);
          setSelectedCategory(null);
          if (department) {
            router.push(`/exam?department=${encodeURIComponent(department)}`);
          } else {
            router.push('/exam');
          }
        }}
      />
    );
  }

  // --- RESULTS VIEW ---
  if (isFinished) {
    return (
      <ExamResultsView
        quizScore={quizScore}
        filteredQuestions={filteredQuestions}
        userAnswers={userAnswers}
        timeLeft={timeLeft}
        selectedCategory={selectedCategory}
        department={department}
        earnedXp={lastEarnedXp}
        topicMeta={topicMeta}
        formatTime={formatTime}
        getHumorMessage={getHumorMessage}
        onReview={() => {
          setIsFinished(false);
          setIsReviewMode(true);
          setCurrentIndex(0);
        }}
        onRestart={resetExam}
        onExit={clearCurrentSession}
      />
    );
  }

  // --- LIVE EXAM (FULLSCREEN FOCUS MODE) ---
  return (
    <div className="flex flex-col h-dvh w-full bg-background overflow-hidden">
      <header className="relative h-14 bg-surface border-b border-outline-variant flex items-center justify-between px-4 lg:px-margin-desktop shrink-0 z-10 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={handleRequestExit}
            className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors"
            aria-label={isReviewMode ? 'Exit Review' : 'Pause or Exit Exam'}
          >
            <X className="w-5 h-5" />
          </button>
          <div className="h-5 w-px bg-outline-variant hidden md:block" />
          <div className="bg-surface-container-high px-3 py-1 rounded-full flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-primary" />
            <span className="text-label-xs text-on-surface font-medium">
              {selectedCategory === 'all' ? 'Full Mock' : selectedCategory}
            </span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-6 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <span className="text-body-base text-on-surface-variant font-medium">
            Question {currentIndex + 1} of {filteredQuestions.length}
          </span>
          {timeLeft !== null && !isReviewMode && (
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all ${
                timeLeft <= TIMER_WARNING_SECONDS
                  ? 'bg-error-container/30 border-error/40'
                  : timeLeft <= TIMER_URGENT_SECONDS
                    ? 'bg-tertiary-fixed-dim/30 border-tertiary/40'
                    : 'bg-secondary-fixed-dim/30 border-secondary/40'
              }`}
            >
              <Timer
                className={`w-4 h-4 ${
                  timeLeft <= TIMER_WARNING_SECONDS
                    ? 'text-error'
                    : timeLeft <= TIMER_URGENT_SECONDS
                      ? 'text-tertiary'
                      : 'text-secondary'
                }`}
              />
              <span
                className={`font-mono text-sm font-bold tabular-nums tracking-tight ${
                  timeLeft <= TIMER_WARNING_SECONDS
                    ? 'text-error'
                    : timeLeft <= TIMER_URGENT_SECONDS
                      ? 'text-tertiary'
                      : 'text-secondary'
                }`}
              >
                {formatTime(timeLeft)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {timeLeft !== null && !isReviewMode && (
            <div className="sm:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container border border-outline-variant">
              <Timer
                className={`w-3.5 h-3.5 ${
                  timeLeft <= TIMER_WARNING_SECONDS
                    ? 'text-error'
                    : timeLeft <= TIMER_URGENT_SECONDS
                      ? 'text-tertiary'
                      : 'text-secondary'
                }`}
              />
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  timeLeft <= TIMER_WARNING_SECONDS
                    ? 'text-error'
                    : timeLeft <= TIMER_URGENT_SECONDS
                      ? 'text-tertiary'
                      : 'text-secondary'
                }`}
              >
                {formatTime(timeLeft)}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setMobileNavigatorOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-outline-variant text-on-surface hover:bg-surface-container text-label-xs font-medium"
            aria-label="Open question navigator"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Grid</span>
          </button>
          {isReviewMode ? (
            <button
              onClick={() => {
                setIsReviewMode(false);
                setIsFinished(true);
              }}
              className="btn-primary text-label-xs py-2"
            >
              Back to Results
            </button>
          ) : (
            <button
              onClick={handleFinish}
              disabled={Object.keys(userAnswers).length === 0}
              className="btn-primary text-label-xs py-2 disabled:opacity-50"
            >
              Submit Exam
            </button>
          )}
        </div>
      </header>

      {currentQuestion ? (
        <div className="flex-1 flex min-h-0 overflow-hidden max-w-[1280px] w-full mx-auto px-4 lg:px-margin-desktop gap-gutter py-6">
          <ExamQuestionPanel
            question={currentQuestion}
            index={currentIndex}
            total={filteredQuestions.length}
            userAnswers={userAnswers}
            isReviewMode={isReviewMode}
            isFlagged={flaggedIds.has(currentQuestion.id)}
            onToggleFlag={toggleFlagCurrent}
            onSelectAnswer={handleSelectAnswer}
            onNext={handleNext}
            onPrevious={handlePrevious}
            hasNext={currentIndex < filteredQuestions.length - 1}
            hasPrevious={currentIndex > 0}
          />

          <ExamNavigator
            filteredQuestions={filteredQuestions}
            userAnswers={userAnswers}
            visitedQuestionIds={visitedIds}
            flaggedQuestionIds={flaggedIds}
            currentIndex={currentIndex}
            isReviewMode={isReviewMode}
            mobileOpen={mobileNavigatorOpen}
            onCloseMobile={() => setMobileNavigatorOpen(false)}
            onNavigate={idx => setCurrentIndex(idx)}
            onFinish={handleFinish}
            onBackToResults={() => {
              setIsReviewMode(false);
              setIsFinished(true);
            }}
          />
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center p-10">
          <div className="card p-10 text-center">
            <p className="text-on-surface-variant">No exam questions found for this topic.</p>
          </div>
        </div>
      )}

      {isExitModalOpen && (
        <ExamExitModal
          examTitle={selectedCategory === 'all' ? 'Full Mock' : selectedCategory || 'Exam'}
          answeredCount={Object.keys(userAnswers).length}
          totalCount={filteredQuestions.length}
          timeLeft={timeLeft}
          formatTime={formatTime}
          onResume={handleResumeFromExitModal}
          onPause={handlePauseAndExit}
          onCancel={handleCancelAndDiscard}
        />
      )}
    </div>
  );
}

export default function ExamPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExamContent />
    </Suspense>
  );
}
