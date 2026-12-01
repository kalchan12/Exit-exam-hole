'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from './AuthProvider';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';

export default function GuestUpsellModal() {
  const { isGuest } = useAuth();
  const [show, setShow] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (isGuest && !pathname?.startsWith('/auth')) {
      const timer = setTimeout(() => {
        if (!sessionStorage.getItem('guestUpsellDismissed')) {
          setShow(true);
        }
      }, 5000);
      return () => clearTimeout(timer);
    } else {
      setShow(false);
    }
  }, [isGuest, pathname]);

  if (!show) return null;

  const dismiss = () => {
    setShow(false);
    sessionStorage.setItem('guestUpsellDismissed', 'true');
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-[100] animate-fade-in">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-ambient-lg p-6 sm:max-w-sm ml-auto relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />

        <button
          onClick={dismiss}
          aria-label="Dismiss guest prompt"
          className="absolute top-4 right-4 text-on-surface-variant hover:text-on-surface transition-colors p-1 rounded-lg hover:bg-surface-container-high"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-4 mb-6 pr-6">
          <div className="w-12 h-12 rounded-xl bg-primary-container/40 flex items-center justify-center flex-shrink-0 text-2xl">
            💾
          </div>
          <div>
            <h4 className="text-on-surface font-bold text-lg leading-tight">Save your progress?</h4>
            <p className="text-on-surface-variant text-sm mt-1.5 leading-relaxed">
              You&apos;re in <strong>Guest Mode</strong>. Create a free account to sync XP, streaks, and exam analytics across devices.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Link
            href="/auth/register"
            className="btn-primary w-full text-center text-sm py-3"
          >
            Create Free Account
          </Link>
          <Link
            href="/auth/login"
            className="w-full text-center text-primary hover:underline text-xs font-semibold py-1.5 transition-colors"
          >
            I already have an account
          </Link>
        </div>
      </div>
    </div>
  );
}
