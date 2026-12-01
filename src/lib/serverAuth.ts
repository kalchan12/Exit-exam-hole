import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createSupabaseServerClient, getSupabaseAdmin } from './supabaseServer';
import { isAdmin } from './rbac';
import { withSupabaseTimeout } from './supabaseClient';

export interface VerifiedAdminContext {
  user: User;
  role: 'admin';
  supabase: SupabaseClient;
}

/**
 * Verifies the current request has an authenticated Supabase session AND
 * an authoritative 'admin' role (via JWT app_metadata or profiles.role).
 * Fails closed (returns null) when unconfigured, paused, or unauthorized.
 */
export async function getAuthenticatedAdmin(): Promise<VerifiedAdminContext | null> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;

    const { data, error } = await withSupabaseTimeout(supabase.auth.getUser(), 4000);
    if (error || !data.user) return null;

    const user = data.user;
    if (isAdmin(user)) {
      return { user, role: 'admin', supabase };
    }

    const reader = getSupabaseAdmin() ?? supabase;
    const { data: profile, error: profileError } = await withSupabaseTimeout(
      reader.from('profiles').select('role').eq('id', user.id).single(),
      4000,
    );

    if (profileError || !profile || !isAdmin(profile.role)) {
      return null;
    }

    return { user, role: 'admin', supabase };
  } catch {
    return null;
  }
}
