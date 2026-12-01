import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAuthenticatedStaff } from '@/lib/serverAuth';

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
  const staff = await getAuthenticatedStaff();
  if (!staff) {
    redirect('/dashboard');
  }

  return <>{children}</>;
}
