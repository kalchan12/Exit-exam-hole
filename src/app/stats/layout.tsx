import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Progress & Analytics',
  description: 'View detailed analytics on your exam performance and topic mastery.',
};

export default function StatsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
