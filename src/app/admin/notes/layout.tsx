import { requireAdminOrRedirect } from '@/lib/serverAuth';

export default async function AdminNotesLayout({ children }: { children: React.ReactNode }) {
  await requireAdminOrRedirect();
  return <>{children}</>;
}
