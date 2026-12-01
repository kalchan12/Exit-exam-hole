import type { UserRole } from './constants/admin';

export interface RoleSource {
  role?: string | null;
  app_metadata?: Record<string, unknown> | null;
}

/**
 * Resolves a verified user role from profile or JWT app_metadata.
 * Defaults strictly to 'user' when missing or unrecognized.
 */
export function getUserRole(source: RoleSource | string | undefined | null): UserRole {
  if (!source) return 'user';
  const rawRole =
    typeof source === 'string'
      ? source
      : source.role ?? source.app_metadata?.role;

  if (rawRole === 'admin' || rawRole === 'moderator') {
    return rawRole;
  }
  return 'user';
}

/** Check if a profile/user/role has the admin role. */
export function isAdmin(source: RoleSource | string | undefined | null): boolean {
  return getUserRole(source) === 'admin';
}

/** Check if a profile/user/role can manage questions (admin or moderator). */
export function canManageQuestions(source: RoleSource | string | undefined | null): boolean {
  const role = getUserRole(source);
  return role === 'admin' || role === 'moderator';
}
