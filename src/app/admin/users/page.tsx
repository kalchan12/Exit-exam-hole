'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isSupabaseConfigured, withSupabaseTimeout } from '@/lib/supabaseClient';
import { useAuth } from '@/components/AuthProvider';
import { isAdmin } from '@/lib/rbac';
import { deleteUserAccountServer, updateUserRoleServer } from '@/app/admin/actions';
import type { UserRole } from '@/lib/constants/admin';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import { AlertCircle, Shield, Trash2 } from 'lucide-react';

interface ProfileRow {
  id: string;
  username: string;
  full_name: string;
  major: string;
  role?: UserRole;
  created_at?: string;
}

export default function UserManagementPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, profileLoading } = useAuth();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const fetchProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured()) {
      setError('Supabase is unconfigured or offline.');
      setLoading(false);
      return;
    }

    try {
      const { data, error: fetchError } = await withSupabaseTimeout(
        supabase
          .from('profiles')
          .select('id, username, full_name, major, role, created_at')
          .order('created_at', { ascending: false }),
        5000,
      );

      if (fetchError) throw fetchError;
      setProfiles((data || []) as ProfileRow[]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load user profiles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || profileLoading) return;
    if (!isAdmin(profile ?? user)) {
      router.replace('/dashboard');
      return;
    }
    fetchProfiles();
  }, [user, profile, authLoading, profileLoading, router, fetchProfiles]);

  const handleRoleChange = async (targetId: string, nextRole: UserRole) => {
    if (targetId === user?.id) {
      setError('You cannot change your own admin role.');
      return;
    }
    setUpdatingRoleId(targetId);
    setError(null);
    try {
      const res = await updateUserRoleServer(targetId, nextRole);
      if (!res.success) {
        throw new Error(res.error || 'Failed to update user role.');
      }
      setProfiles(prev => prev.map(p => (p.id === targetId ? { ...p, role: nextRole } : p)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleDeleteUser = async (id: string, username: string) => {
    if (id === user?.id) {
      setError('You cannot delete your own active admin account.');
      return;
    }
    if (!confirm(`Delete account for "@${username}"? This cannot be undone.`)) return;

    setDeletingId(id);
    setError(null);
    try {
      const res = await deleteUserAccountServer(id);
      if (res.success) {
        setProfiles(prev => prev.filter(p => p.id !== id));
      } else {
        setError(res.error || 'Failed to delete user account.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred while deleting.');
    } finally {
      setDeletingId(null);
    }
  };

  if (authLoading || profileLoading || loading) {
    return <PageSkeleton />;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 py-4">
      <AdminPageHeader
        title="User"
        accent="Management"
        subtitle="Manage registered student profiles and RBAC roles."
        actions={
          <div className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
            <span className="text-label-xs font-bold text-on-surface">
              {profiles.length} Users
            </span>
          </div>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-error-container border border-error/30 text-on-error-container text-label-sm flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {profiles.map(p => {
          const isSelf = p.id === user?.id;
          const role: UserRole = p.role || 'user';
          return (
            <div key={p.id} className="card p-6 flex flex-col justify-between space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center text-lg font-bold shrink-0">
                  {p.username?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-body-base font-bold text-on-surface truncate">
                      {p.full_name || 'No Name'}
                    </h3>
                    {isSelf && (
                      <span className="badge bg-primary-fixed text-on-primary-fixed text-[10px]">
                        You
                      </span>
                    )}
                  </div>
                  <p className="text-label-xs text-primary font-semibold">@{p.username}</p>
                  <p className="text-label-xs text-on-surface-variant mt-1">
                    {p.major || 'Computer Science and Engineering'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-outline-variant">
                <div className="flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-on-surface-variant" />
                  <select
                    value={role}
                    disabled={isSelf || updatingRoleId === p.id}
                    onChange={e => handleRoleChange(p.id, e.target.value as UserRole)}
                    aria-label={`Role for ${p.username}`}
                    className="input-field h-8 py-0 px-2.5 text-label-xs w-auto min-w-[110px] disabled:opacity-60"
                  >
                    <option value="user">user</option>
                    <option value="moderator">moderator</option>
                    <option value="admin">admin</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteUser(p.id, p.username)}
                  disabled={deletingId === p.id || isSelf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-error-container/40 text-error hover:bg-error hover:text-on-error text-label-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deletingId === p.id ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          );
        })}

        {profiles.length === 0 && !error && (
          <div className="col-span-full card p-12 text-center">
            <p className="text-on-surface-variant">No user profiles found.</p>
          </div>
        )}
      </div>
    </div>
  );
}
