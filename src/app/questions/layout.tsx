import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Practice Questions',
  description: 'Practice curated exit exam questions by topic, difficulty, and missed-question drills.',
};

export default function QuestionsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
