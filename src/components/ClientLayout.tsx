'use client';

import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Sidebar from './Sidebar';
import { useAuth } from './AuthProvider';
import GuestUpsellModal from './GuestUpsellModal';
import ErrorBoundary from './ui/ErrorBoundary';

interface ExamFocusContextValue {
  isExamActive: boolean;
  setExamActive: (active: boolean) => void;
}

const ExamFocusContext = createContext<ExamFocusContextValue>({
  isExamActive: false,
  setExamActive: () => {},
});

export function useExamFocus() {
  return useContext(ExamFocusContext);
}

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExamActive, setExamActive] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isGuest, loading } = useAuth();

  const isAuthRoute = pathname === '/' || pathname === '/home' || pathname?.startsWith('/auth');
  const hideAppChrome = isExamActive && pathname === '/exam';

  const examFocusValue = useMemo(
    () => ({ isExamActive, setExamActive }),
    [isExamActive],
  );

  useEffect(() => {
    if (pathname !== '/exam' && isExamActive) {
      setExamActive(false);
    }
  }, [pathname, isExamActive]);

  useEffect(() => {
    if (!loading && !user && !isGuest && !isAuthRoute) {
      router.push('/auth/login');
    }
  }, [loading, user, isGuest, isAuthRoute, router]);

  return (
    <ExamFocusContext.Provider value={examFocusValue}>
      {isAuthRoute ? (
        <main className="min-h-screen">
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      ) : loading || (!user && !isGuest) ? (
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div
          className={
            hideAppChrome
              ? 'h-dvh w-full overflow-hidden bg-background'
              : 'flex flex-col lg:flex-row min-h-screen'
          }
        >
          {!hideAppChrome && (
            <Sidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
          )}
          <main
            className={
              hideAppChrome
                ? 'h-dvh w-full overflow-hidden bg-background'
                : `flex-1 transition-all duration-300 min-h-screen pt-16 lg:pt-0 ${
                    isCollapsed ? 'lg:ml-20' : 'lg:ml-64'
                  }`
            }
          >
            <div
              className={
                hideAppChrome
                  ? 'h-full w-full'
                  : 'max-w-full mx-auto px-margin-mobile lg:px-margin-desktop py-6 lg:py-8'
              }
            >
              <ErrorBoundary>{children}</ErrorBoundary>
            </div>
          </main>
          {!hideAppChrome && <GuestUpsellModal />}
        </div>
      )}
    </ExamFocusContext.Provider>
  );
}
