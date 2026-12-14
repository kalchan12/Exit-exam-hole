import { requireAdminOrRedirect } from '@/lib/serverAuth';

export default async function AdminDocumentsLayout({ children }: { children: React.ReactNode }) {
  await requireAdminOrRedirect();
  return <>{children}</>;
}
