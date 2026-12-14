import { requireAdminOrRedirect } from '@/lib/serverAuth';

export default async function AdminBytesLayout({ children }: { children: React.ReactNode }) {
  await requireAdminOrRedirect();
  return <>{children}</>;
}
