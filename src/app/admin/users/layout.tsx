import { requireAdminOrRedirect } from '@/lib/serverAuth';

export default async function AdminUsersLayout({ children }: { children: React.ReactNode }) {
  await requireAdminOrRedirect();
  return <>{children}</>;
}
