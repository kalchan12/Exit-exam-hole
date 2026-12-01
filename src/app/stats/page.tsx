'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';

export default function StatsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/progress');
  }, [router]);

  return <PageSkeleton />;
}
