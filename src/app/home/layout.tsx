import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Home',
  description:
    'Prepare for your Ethiopian university exit exam with curated past papers, timed mock simulations, study notes, and progress tracking.',
};

export default function HomeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
