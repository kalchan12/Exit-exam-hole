import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
const rawAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

const PLACEHOLDER_URLS = new Set([
  'https://your-project.supabase.co',
  'https://placeholder-domain.supabase.co',
  'https://placeholder.supabase.co',
]);

const PLACEHOLDER_KEYS = new Set([
  'your-anon-key',
  'placeholder-anon-key',
]);

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Returns true only when real (non-placeholder) Supabase environment variables are configured.
 */
export function isSupabaseConfigured(): boolean {
  if (!rawUrl || !rawAnonKey) return false;
  if (PLACEHOLDER_URLS.has(rawUrl) || PLACEHOLDER_KEYS.has(rawAnonKey)) return false;
  return isValidHttpUrl(rawUrl);
}

const supabaseUrl = isSupabaseConfigured() ? rawUrl : 'https://placeholder.supabase.co';
const supabaseAnonKey = isSupabaseConfigured() ? rawAnonKey : 'placeholder-anon-key';

export const supabase: SupabaseClient = createBrowserClient(supabaseUrl, supabaseAnonKey);

/**
 * Races a Supabase/async operation against a timeout so a paused or unreachable
 * backend never hangs the UI indefinitely.
 */
export async function withSupabaseTimeout<T>(
  promise: PromiseLike<T>,
  timeoutMs = 5000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Supabase request timed out')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
