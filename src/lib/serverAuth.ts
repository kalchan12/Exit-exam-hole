import type { SupabaseClient, User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient, getSupabaseAdmin } from './supabaseServer';
import { canManageQuestions, getUserRole, isAdmin } from './rbac';
import { withSupabaseTimeout } from './supabaseClient';
import type { UserRole } from './constants/admin';

export interface VerifiedStaffContext {
  user: User;
  role: Extract<UserRole, 'admin' | 'moderator'>;
  supabase: SupabaseClient;
}

export interface VerifiedAdminContext {
  user: User;
  role: 'admin';
  supabase: SupabaseClient;
}

/**
 * Verifies the current request has an authenticated Supabase session and resolves
 * whether the caller holds 'admin' or 'moderator' permissions.
 * Fails closed (returns null) when unconfigured, paused, or unauthorized.
 */
export async function getAuthenticatedStaff(): Promise<VerifiedStaffContext | null> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;

    const { data, error } = await withSupabaseTimeout(supabase.auth.getUser(), 4000);
    if (error || !data.user) return null;

    const user = data.user;
    const jwtRole = getUserRole(user);
    if (jwtRole === 'admin' || jwtRole === 'moderator') {
      return { user, role: jwtRole, supabase };
    }

    const reader = getSupabaseAdmin() ?? supabase;
    const { data: profile, error: profileError } = await withSupabaseTimeout(
      reader.from('profiles').select('role').eq('id', user.id).single(),
      4000,
    );

    if (profileError || !profile || !canManageQuestions(profile.role)) {
      return null;
    }

    return {
      user,
      role: isAdmin(profile.role) ? 'admin' : 'moderator',
      supabase,
    };
  } catch {
    return null;
  }
}

/**
 * Verifies the current request has an authenticated Supabase session AND
 * an authoritative 'admin' role (via JWT app_metadata or profiles.role).
 * Fails closed (returns null) when unconfigured, paused, or unauthorized.
 */
export async function getAuthenticatedAdmin(): Promise<VerifiedAdminContext | null> {
  const staff = await getAuthenticatedStaff();
  if (!staff || staff.role !== 'admin') return null;
  return { user: staff.user, role: 'admin', supabase: staff.supabase };
}

/**
 * Server Component guard that redirects non-admin callers to /dashboard.
 */
export async function requireAdminOrRedirect(): Promise<VerifiedAdminContext> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    redirect('/dashboard');
  }
  return admin;
}
