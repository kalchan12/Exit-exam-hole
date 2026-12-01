import { describe, expect, test } from 'bun:test';
import { getUserRole, isAdmin, canManageQuestions } from '../src/lib/rbac';

describe('RBAC role resolution', () => {
  test('never grants admin based on username string', () => {
    expect(isAdmin('psycho')).toBe(false);
    expect(getUserRole('psycho')).toBe('user');
  });

  test('grants admin only when role or app_metadata.role is admin', () => {
    expect(isAdmin({ role: 'admin' })).toBe(true);
    expect(isAdmin({ app_metadata: { role: 'admin' } })).toBe(true);
    expect(isAdmin({ role: 'moderator' })).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  test('canManageQuestions allows admin and moderator only', () => {
    expect(canManageQuestions({ role: 'admin' })).toBe(true);
    expect(canManageQuestions({ role: 'moderator' })).toBe(true);
    expect(canManageQuestions({ role: 'user' })).toBe(false);
    expect(canManageQuestions(undefined)).toBe(false);
  });
});
