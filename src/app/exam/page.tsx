'use client';

import { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import { useMounted } from '@/hooks/useMounted';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  filterExamQuestions,
  getQuestions,
  getMicrocomputerQuestions,
  isMicrocomputerSource,
  type Question,
  invalidateQuestionsCache,
  DEPARTMENT_SOURCES,
  isBackendOffline,
} from '@/lib/dataLoader';
import {
  clearExamSession,
  getExamIdentifier,
  getRemainingSecondsFromSession,
  loadExamSession,
  readSavedExamSummaries,
  saveExamSession,
  type SavedSessionSummary,
  type StoredExamSession,
} from '@/lib/examSession';
import {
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
  Pause,
  Cpu,
  ArrowRight,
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
  const [microQuestions, setMicroQuestions] = useState<Question[]>([]);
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
  const [selfGrades, setSelfGrades] = useState<Record<string, 'correct' | 'review'>>({});
  const [visitedIds, setVisitedIds] = useState<Set<string>>(new Set());
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [mobileNavigatorOpen, setMobileNavigatorOpen] = useState(false);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [pausedSessions, setPausedSessions] = useState<Record<string, SavedSessionSummary>>({});
  const [lastEarnedXp, setLastEarnedXp] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState<{ correct: number; total: number; writtenCount?: number }>({
    correct: 0,
    total: 0,
  });
  const [isDisclaimerAccepted, setIsDisclaimerAccepted] = useState(false);
  const [hasSavedSessionForCurrent, setHasSavedSessionForCurrent] = useState(false);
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

  // Refresh paused/interrupted-session badges after mount or when returning to the exam list
  useEffect(() => {
    if (!mounted || selectedCategory) return;
    const microSources = Array.from(new Set(microQuestions.map(q => q.source)));
    setPausedSessions(readSavedExamSummaries([...topics, ...microSources, 'Daily Challenge']));
  }, [mounted, selectedCategory, topics, microQuestions]);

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
    const [allQs, microQs] = await Promise.all([
      getQuestions(),
      getMicrocomputerQuestions(),
    ]);
    const examQs = filterExamQuestions(allQs);
    setQuestions(examQs);
    setMicroQuestions(microQs);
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
    if (isMicrocomputerSource(selectedCategory)) {
      return microQuestions.filter(q => q.source === selectedCategory);
    }
    if (selectedCategory === 'Daily Challenge') {
      const indices = getDailyChallenge(questions.length);
      return indices.map(i => questions[i]).filter(Boolean);
    }
    if (selectedCategory === 'all') return questions;
    return questions.filter(q => q.source === selectedCategory);
  }, [questions, microQuestions, selectedCategory]);

  // Restore localStorage state when entering an exam (supports resume after pause OR interruption)
  useEffect(() => {
    if (!selectedCategory || filteredQuestions.length === 0) return;
    if (restoredKeyRef.current === selectedCategory) return;
    restoredKeyRef.current = selectedCategory;
    skipPersistRef.current = false;

    const parsed = loadExamSession(selectedCategory);
    if (parsed) {
      setUserAnswers(parsed.userAnswers || {});
      setSelfGrades(parsed.selfGrades || {});
      setVisitedIds(new Set(parsed.visitedIds || []));
      setFlaggedIds(new Set(parsed.flaggedIds || []));
      setCurrentIndex(
        Math.min(parsed.currentIndex || 0, Math.max(0, filteredQuestions.length - 1)),
      );
      const restoredTimeLeft = getRemainingSecondsFromSession(parsed);
      // Freeze until user explicitly hits Resume if the session was interrupted/paused
      endsAtRef.current = null;
      setTimeLeft(restoredTimeLeft);
      const isInProgress =
        Boolean(parsed.isDisclaimerAccepted) && !parsed.isFinished && !parsed.isReviewMode;
      setHasSavedSessionForCurrent(isInProgress);
      // Show Resume/Abort interstitial for in-progress saved sessions; restore finished/review immediately
      setIsDisclaimerAccepted(isInProgress ? false : Boolean(parsed.isDisclaimerAccepted));
      setIsFinished(Boolean(parsed.isFinished));
      setIsReviewMode(Boolean(parsed.isReviewMode));
      setIsExitModalOpen(false);
      setQuizScore(parsed.quizScore || { correct: 0, total: filteredQuestions.length });
      setLastEarnedXp(parsed.lastEarnedXp ?? null);
      return;
    }

    setUserAnswers({});
    setSelfGrades({});
    setVisitedIds(new Set());
    setFlaggedIds(new Set());
    setLastEarnedXp(null);
    setCurrentIndex(0);
    setTimeLeft(null);
    endsAtRef.current = null;
    setHasSavedSessionForCurrent(false);
    setIsFinished(false);
    setIsReviewMode(false);
    setIsExitModalOpen(false);
    setQuizScore({ correct: 0, total: 0 });
    setIsDisclaimerAccepted(false);
  }, [selectedCategory, filteredQuestions.length]);

  // Persist exam session to localStorage so reloads, tab closes, and interruptions can resume
  useEffect(() => {
    if (!selectedCategory || !isDisclaimerAccepted || skipPersistRef.current) return;
    const payload: StoredExamSession = {
      userAnswers,
      visitedIds: Array.from(visitedIds),
      flaggedIds: Array.from(flaggedIds),
      selfGrades,
      currentIndex,
      timeLeft,
      endsAt: isExitModalOpen ? null : endsAtRef.current,
      isDisclaimerAccepted,
      isFinished,
      isReviewMode,
      isPaused: isExitModalOpen,
      savedAt: Date.now(),
      totalCount: filteredQuestions.length,
      quizScore,
      lastEarnedXp,
    };
    saveExamSession(selectedCategory, payload);
  }, [
    selectedCategory,
    userAnswers,
    visitedIds,
    flaggedIds,
    selfGrades,
    currentIndex,
    timeLeft,
    isDisclaimerAccepted,
    isFinished,
    isReviewMode,
    isExitModalOpen,
    filteredQuestions.length,
    quizScore,
    lastEarnedXp,
  ]);

  // Freeze remaining time cleanly if tab is closed, reloaded, or navigated away mid-exam
  useEffect(() => {
    if (!selectedCategory || !isDisclaimerAccepted || isFinished || isReviewMode) return;
    const handlePageHide = () => {
      if (skipPersistRef.current) return;
      const frozenTime =
        endsAtRef.current !== null
          ? Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000))
          : timeLeft;
      saveExamSession(selectedCategory, {
        userAnswers,
        visitedIds: Array.from(visitedIds),
        flaggedIds: Array.from(flaggedIds),
        selfGrades,
        currentIndex,
        timeLeft: frozenTime,
        endsAt: null,
        isDisclaimerAccepted: true,
        isFinished: false,
        isReviewMode: false,
        isPaused: true,
        savedAt: Date.now(),
        totalCount: filteredQuestions.length,
        quizScore,
        lastEarnedXp,
      });
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [
    selectedCategory,
    isDisclaimerAccepted,
    isFinished,
    isReviewMode,
    userAnswers,
    visitedIds,
    flaggedIds,
    selfGrades,
    currentIndex,
    timeLeft,
    filteredQuestions.length,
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

  const handleSelfGrade = useCallback((questionId: string, grade: 'correct' | 'review') => {
    setSelfGrades(prev => ({ ...prev, [questionId]: grade }));
  }, []);

  const answeredCount = useMemo(
    () =>
      filteredQuestions.filter(q => (userAnswers[q.id] || '').trim().length > 0).length,
    [filteredQuestions, userAnswers],
  );

  const handleFinish = useCallback(() => {
    if (isFinished || isReviewMode || filteredQuestions.length === 0) return;

    const entries: Array<{ id: string; isCorrect: boolean; topic: string }> = [];
    let correct = 0;
    let gradableTotal = 0;
    let writtenCount = 0;
    filteredQuestions.forEach(q => {
      const isDefine = q.type === 'define' || q.options.length === 0;
      if (isDefine) {
        writtenCount++;
        return;
      }
      gradableTotal++;
      const selected = userAnswers[q.id];
      if (selected !== undefined && selected.trim().length > 0) {
        const isCorrect = selected === q.answer;
        if (isCorrect) correct++;
        entries.push({ id: q.id, isCorrect, topic: q.topic });
      }
    });

    if (entries.length > 0) {
      const beforeXp = getProgress().xp;
      const examId = selectedCategory ? getExamIdentifier(selectedCategory) : undefined;
      const updated = recordExamSubmission(entries, correct, gradableTotal, examId);
      setProgressState(updated);
      setLastEarnedXp(Math.max(0, updated.xp - beforeXp));
      if (user) syncProgressToRemote(user.id);
    } else {
      setLastEarnedXp(0);
    }

    endsAtRef.current = null;
    setQuizScore({ correct, total: gradableTotal, writtenCount });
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
    if (isMicrocomputerSource(selectedCategory)) {
      router.push('/microcomputer');
    } else if (department) {
      router.push(`/exam?department=${encodeURIComponent(department)}`);
    } else {
      router.push('/exam');
    }
  }, [selectedCategory, department, router]);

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
        clearExamSession(selectedCategory);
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
      const payload: StoredExamSession = {
        userAnswers,
        visitedIds: Array.from(visitedIds),
        flaggedIds: Array.from(flaggedIds),
        selfGrades,
        currentIndex,
        timeLeft: frozenTimeLeft,
        endsAt: null,
        isDisclaimerAccepted: true,
        isFinished: false,
        isReviewMode: false,
        isPaused: true,
        savedAt: Date.now(),
        totalCount: filteredQuestions.length,
        quizScore,
        lastEarnedXp,
      };
      saveExamSession(selectedCategory, payload);
      setPausedSessions(prev => ({
        ...prev,
        [selectedCategory]: {
          answeredCount: filteredQuestions.filter(
            q => (userAnswers[q.id] || '').trim().length > 0,
          ).length,
          totalCount: filteredQuestions.length,
          timeLeft: frozenTimeLeft,
          isPaused: true,
          savedAt: Date.now(),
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
    selfGrades,
    currentIndex,
    filteredQuestions,
    quizScore,
    lastEarnedXp,
    setExamActive,
    navigateBackToList,
  ]);

  const handleCancelAndDiscard = useCallback(() => {
    stopTimerAndFreeze();
    skipPersistRef.current = true;
    if (selectedCategory) {
      clearExamSession(selectedCategory);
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
    setSelfGrades({});
    setVisitedIds(new Set());
    setFlaggedIds(new Set());
    setLastEarnedXp(null);
    setIsFinished(false);
    setIsReviewMode(false);
    setHasSavedSessionForCurrent(false);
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
      } else if (
        (e.key === 'f' || e.key === 'F') &&
        !isReviewMode &&
        currentQuestion.type !== 'true_false'
      ) {
        e.preventDefault();
        toggleFlagCurrent();
      } else if (!isReviewMode && currentQuestion.type !== 'define' && currentQuestion.options.length > 0) {
        if (currentQuestion.type === 'true_false') {
          if (e.key === '1' || e.key === 't' || e.key === 'T') {
            e.preventDefault();
            handleSelectAnswer('True');
          } else if (e.key === '2' || e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            handleSelectAnswer('False');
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
      clearExamSession(selectedCategory);
    }
  }, [selectedCategory]);

  const resetExam = () => {
    clearCurrentSession();
    setCurrentIndex(0);
    setUserAnswers({});
    setSelfGrades({});
    setVisitedIds(new Set());
    setFlaggedIds(new Set());
    setLastEarnedXp(null);
    setHasSavedSessionForCurrent(false);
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

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="flex-1 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
              Timed Simulator
            </div>
            <h1 className="text-headline-3xl font-extrabold text-on-surface tracking-tight">Exit Exam</h1>
            <p className="text-body-base text-on-surface-variant max-w-xl">
              Select your department to practice past-year exit exams in distraction-free focus mode with full explanations after submission.
            </p>
          </div>
          <div className="flex items-center gap-6 shrink-0 rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 px-6 py-4 shadow-ambient">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1.5">
                <Zap className="w-4 h-4 text-primary" />
                <span className="text-headline-xl-mobile font-extrabold text-on-surface tabular-nums">
                  {progress.xp.toLocaleString()}
                </span>
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">XP</div>
            </div>
            <div className="w-px h-8 bg-outline-variant/80" />
            <div className="text-center">
              <div className="flex items-center justify-center gap-1.5">
                <Flame className="w-4 h-4 text-secondary" />
                <span className="text-headline-xl-mobile font-extrabold text-on-surface tabular-nums">
                  {progress.streak}
                </span>
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">Streak</div>
            </div>
            <div className="w-px h-8 bg-outline-variant/80" />
            <div className="text-center">
              <div className="flex items-center justify-center gap-1.5">
                <FileText className="w-4 h-4 text-tertiary" />
                <span className="text-headline-xl-mobile font-extrabold text-on-surface tabular-nums">
                  {questions.length.toLocaleString()}
                </span>
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">Exam Qs</div>
            </div>
          </div>
        </div>

        <div className="relative max-w-2xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search departments..."
            aria-label="Search departments"
            className="input-field pl-11"
          />
        </div>

        <Link
          href="/microcomputer"
          className="group relative overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 shadow-ambient transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-ambient-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        >
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary to-secondary" />
          <div className="flex items-start sm:items-center gap-4 pl-1">
            <div className="w-12 h-12 rounded-xl bg-primary/[0.08] border border-primary/20 text-primary flex items-center justify-center shrink-0">
              <Cpu className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-on-surface-variant">
                <span className="text-primary">CSEg 4207 · Course Prep</span>
                <span className="text-outline">•</span>
                <span>Not an Exit Exam</span>
              </div>
              <h2 className="text-headline-xl-mobile font-bold text-on-surface group-hover:text-primary transition-colors">
                Microcomputer &amp; Interfacing
              </h2>
              <p className="text-label-sm text-on-surface-variant">
                Chapters 1–6 quizzes, 50-question Final Exam, expanded summary notes &amp; full answer explanations.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-label-sm font-semibold text-primary shrink-0 pl-1 sm:pl-0">
            Open Hub <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </Link>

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
                  className={`group flex flex-col items-start p-6 text-left rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 shadow-ambient transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-ambient-md animate-in fade-in slide-in-from-bottom-4 ${
                    count === 0 ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-5">
                    <div className="w-11 h-11 rounded-xl bg-primary/[0.08] border border-primary/15 flex items-center justify-center text-lg group-hover:bg-primary/[0.12] transition-colors">
                      {meta.icon}
                    </div>
                    {count === 0 ? (
                      <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-on-surface-variant">
                        Coming soon
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                        Ready
                      </span>
                    )}
                  </div>

                  <span className="block text-[17px] font-bold text-on-surface leading-snug mb-1.5 group-hover:text-primary transition-colors">
                    {dept}
                  </span>

                  <span className="block text-label-xs text-on-surface-variant flex-1 mb-5">
                    {sources.length} exam set{sources.length !== 1 ? 's' : ''} configured
                  </span>

                  <div className="w-full pt-3.5 border-t border-outline-variant/60 flex items-center justify-between">
                    <span className="text-label-xs font-semibold text-on-surface tabular-nums">
                      {count} <span className="font-normal text-on-surface-variant">questions</span>
                    </span>
                    <ArrowRight className="w-4 h-4 text-on-surface-variant group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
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
                  className="group relative flex flex-col overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-surface-container-low border border-outline-variant/80 shadow-ambient transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-ambient-md animate-in fade-in slide-in-from-bottom-4"
                >
                  {pausedInfo && <div className="h-[3px] w-full bg-secondary" />}
                  <button
                    type="button"
                    onClick={openExam}
                    className="flex flex-col items-start p-6 text-left w-full flex-1"
                  >
                    <div className="flex items-center justify-between w-full mb-5 gap-2">
                      <div className="w-11 h-11 rounded-xl bg-primary/[0.08] border border-primary/15 flex items-center justify-center text-lg group-hover:bg-primary/[0.12] transition-colors">
                        {is2017 ? '🎓' : meta.icon}
                      </div>
                      {pausedInfo && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary">
                          <PauseCircle className="w-3.5 h-3.5" />
                          Paused
                        </span>
                      )}
                    </div>
                    <span className="block text-[17px] font-bold text-on-surface leading-snug mb-1.5 group-hover:text-primary transition-colors text-left pr-6">
                      {topic}
                    </span>
                    <span className="block text-label-xs text-on-surface-variant leading-relaxed flex-1 mb-5 text-left">
                      {pausedInfo
                        ? `${pausedInfo.answeredCount}/${count} answered${pausedInfo.timeLeft !== null ? ` · ${formatTime(pausedInfo.timeLeft)} left` : ''} — click to resume.`
                        : displayDesc}
                    </span>
                    <div className="w-full pt-3.5 border-t border-outline-variant/60 flex items-center justify-between">
                      <span className="text-label-xs font-semibold text-on-surface tabular-nums">
                        {count} <span className="font-normal text-on-surface-variant">questions</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-label-xs font-semibold text-primary">
                        {pausedInfo ? 'Resume' : 'Start'}
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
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

  // --- DISCLAIMER / RESUME MODAL ---
  if (!isDisclaimerAccepted) {
    const savedSummary: SavedSessionSummary | null =
      hasSavedSessionForCurrent && selectedCategory
        ? {
            answeredCount,
            totalCount: filteredQuestions.length,
            timeLeft,
            isPaused: true,
            savedAt: Date.now(),
          }
        : null;

    return (
      <ExamDisclaimerModal
        selectedCategory={selectedCategory}
        savedSession={savedSummary}
        totalQuestions={filteredQuestions.length}
        durationSeconds={getExamDurationSeconds(filteredQuestions.length, selectedCategory)}
        onAccept={() => {
          setHasSavedSessionForCurrent(false);
          setIsDisclaimerAccepted(true);
          setExamActive(true);
        }}
        onResume={() => {
          setHasSavedSessionForCurrent(false);
          setIsDisclaimerAccepted(true);
          setExamActive(true);
        }}
        onDiscard={() => {
          if (selectedCategory) {
            clearExamSession(selectedCategory);
            setPausedSessions(prev => {
              if (!(selectedCategory in prev)) return prev;
              const next = { ...prev };
              delete next[selectedCategory];
              return next;
            });
          }
          setUserAnswers({});
          setSelfGrades({});
          setVisitedIds(new Set());
          setFlaggedIds(new Set());
          setCurrentIndex(0);
          setTimeLeft(null);
          endsAtRef.current = null;
          setHasSavedSessionForCurrent(false);
          setIsFinished(false);
          setIsReviewMode(false);
          setQuizScore({ correct: 0, total: 0 });
          setLastEarnedXp(null);
        }}
        onGoBack={() => {
          setExamActive(false);
          setSelectedCategory(null);
          navigateBackToList();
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
        selfGrades={selfGrades}
        timeLeft={timeLeft}
        selectedCategory={selectedCategory}
        department={department}
        earnedXp={lastEarnedXp}
        topicMeta={topicMeta}
        formatTime={formatTime}
        getHumorMessage={getHumorMessage}
        onSelfGrade={handleSelfGrade}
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
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleRequestExit}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors text-label-xs font-medium"
            aria-label={isReviewMode ? 'Exit Review' : 'Pause or Abort Exam'}
          >
            {isReviewMode ? <X className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            <span className="hidden sm:inline">{isReviewMode ? 'Exit Review' : 'Pause / Exit'}</span>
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
              disabled={answeredCount === 0}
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
            selfGrades={selfGrades}
            isReviewMode={isReviewMode}
            isFlagged={flaggedIds.has(currentQuestion.id)}
            onToggleFlag={toggleFlagCurrent}
            onSelectAnswer={handleSelectAnswer}
            onSelfGrade={handleSelfGrade}
            onNext={handleNext}
            onPrevious={handlePrevious}
            hasNext={currentIndex < filteredQuestions.length - 1}
            hasPrevious={currentIndex > 0}
          />

          <ExamNavigator
            filteredQuestions={filteredQuestions}
            userAnswers={userAnswers}
            selfGrades={selfGrades}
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
          answeredCount={answeredCount}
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
