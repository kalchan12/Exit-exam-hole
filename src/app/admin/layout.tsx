import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAuthenticatedAdmin } from '@/lib/serverAuth';

export const metadata: Metadata = {
  title: 'Admin',
  description: 'Administrative tools for managing content and users.',
};

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    redirect('/dashboard');
  }

  return <>{children}</>;
}
