import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Microcomputer & Interfacing | ExitPrep Course Prep',
  description:
    'CSEg 4207 Microcomputer & Interfacing study guide, chapter summaries, chapter quizzes, Final Exam simulator, and full answer explanations.',
};

export default function MicrocomputerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
