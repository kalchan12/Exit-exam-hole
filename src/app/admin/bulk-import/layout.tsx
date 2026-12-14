import { requireAdminOrRedirect } from '@/lib/serverAuth';

export default async function AdminBulkImportLayout({ children }: { children: React.ReactNode }) {
  await requireAdminOrRedirect();
  return <>{children}</>;
}
