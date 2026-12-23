'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import { supabase, isSupabaseConfigured, withSupabaseTimeout } from '@/lib/supabaseClient';
import type { User } from '@supabase/supabase-js';
import type { UserRole } from '@/lib/constants/admin';
import { resetProgress } from '@/lib/progressManager';
import { getSafeImageExtension, validateAvatarFile } from '@/lib/utils';

function clearSupabaseAuthStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch {
    /* ignore storage errors */
  }
}

export interface Profile {
  username: string;
  full_name: string;
  major: string;
  gender: string;
  avatar_url: string | null;
  bio?: string;
  role?: UserRole;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  isGuest: boolean;
  signUp: (
    email: string,
    password: string,
    profileData: {
      username: string;
      fullName: string;
      major: string;
      gender: string;
      avatarFile?: File | null;
    },
  ) => Promise<{ error: string | null; hasSession?: boolean }>;
  signIn: (usernameOrEmail: string, password: string) => Promise<{ error: string | null }>;
  updateProfile: (
    profileData: Partial<Profile> & { avatarFile?: File },
  ) => Promise<{ error: string | null }>;
  loginAsGuest: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  profileLoading: false,
  isGuest: false,
  signUp: async () => ({ error: null }),
  signIn: async () => ({ error: null }),
  updateProfile: async () => ({ error: null }),
  loginAsGuest: () => {},
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  const signingOutRef = useRef(false);
  const lastFetchedProfileRef = useRef<{ userId: string; at: number } | null>(null);

  const fetchProfile = useCallback(async (userId: string, force = false) => {
    if (!isSupabaseConfigured()) return;
    const last = lastFetchedProfileRef.current;
    if (!force && last && last.userId === userId && Date.now() - last.at < 5000) {
      return;
    }
    lastFetchedProfileRef.current = { userId, at: Date.now() };
    setProfileLoading(true);
    try {
      const { data, error } = await withSupabaseTimeout(
        supabase
          .from('profiles')
          .select('username, full_name, major, gender, avatar_url, bio, role')
          .eq('id', userId)
          .single(),
        4500,
      );

      if (error) {
        console.warn('Error fetching profile:', error.message);
      } else {
        setProfile(data as Profile);
      }
    } catch (err) {
      console.warn('Profile fetch failed or timed out:', err);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsGuest(localStorage.getItem('isGuest') === 'true');
    }

    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    withSupabaseTimeout(supabase.auth.getSession(), 4500)
      .then(({ data: { session }, error }) => {
        if (cancelled) return;
        if (error) {
          console.warn('Supabase session error:', error.message);
          const msg = error.message.toLowerCase();
          if (msg.includes('refresh token') || msg.includes('invalid grant') || msg.includes('jwt')) {
            clearSupabaseAuthStorage();
          }
        }
        if (signingOutRef.current) {
          setLoading(false);
          return;
        }
        const currentUser = session?.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          fetchProfile(currentUser.id);
        }
        setLoading(false);
      })
      .catch(err => {
        if (cancelled) return;
        console.warn('Supabase session check failed/timed out:', err);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (signingOutRef.current) return;

      if (event === 'SIGNED_OUT') {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      if (session?.user) {
        const newUser = session.user;
        setUser(newUser);
        fetchProfile(newUser.id);
        setIsGuest(false);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('isGuest');
        }
      } else {
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const uploadAvatarForUser = useCallback(async (userId: string, file: File) => {
    const ext = getSafeImageExtension(file);
    const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: uploadError } = await withSupabaseTimeout(
      supabase.storage.from('avatars').upload(filePath, file, {
        contentType: file.type,
        upsert: false,
      }),
      8000,
    );
    if (uploadError) {
      return { url: null, error: uploadError.message };
    }
    const {
      data: { publicUrl },
    } = supabase.storage.from('avatars').getPublicUrl(filePath);
    return { url: publicUrl, error: null };
  }, []);

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      profileData: {
        username: string;
        fullName: string;
        major: string;
        gender: string;
        avatarFile?: File | null;
      },
    ) => {
      if (!isSupabaseConfigured()) {
        return { error: 'Cloud authentication is currently offline. Please use Guest Mode.' };
      }

      if (profileData.avatarFile) {
        const validationError = validateAvatarFile(profileData.avatarFile);
        if (validationError) return { error: validationError };
      }

      const normalizedUsername = profileData.username.trim();
      if (!normalizedUsername) {
        return { error: 'Username is required.' };
      }

      setLoading(true);
      try {
        try {
          const { data: taken, error: checkError } = await withSupabaseTimeout(
            supabase.rpc('is_username_taken', { p_username: normalizedUsername }),
            4500,
          );
          if (checkError) {
            console.warn('Username availability check failed:', {
              code: checkError.code,
              message: checkError.message,
            });
          } else if (taken === true) {
            return { error: 'Username is already taken. Please choose another one.' };
          }
        } catch (checkErr) {
          console.warn('Username availability check timed out:', checkErr);
        }

        const { data: authData, error: authError } = await withSupabaseTimeout(
          supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                username: normalizedUsername,
                full_name: profileData.fullName.trim(),
                major: profileData.major.trim(),
                gender: profileData.gender,
                avatar_url: null,
              },
            },
          }),
          8000,
        );

        if (authError) {
          return { error: authError.message };
        }
        if (!authData.user) {
          return { error: 'Failed to create user' };
        }

        // Only upload avatar after user creation & active session exist
        if (profileData.avatarFile && authData.session) {
          const uploaded = await uploadAvatarForUser(authData.user.id, profileData.avatarFile);
          if (uploaded.url) {
            await supabase
              .from('profiles')
              .update({ avatar_url: uploaded.url })
              .eq('id', authData.user.id);
          }
        }

        return { error: null, hasSession: Boolean(authData.session) };
      } catch (err: unknown) {
        return { error: err instanceof Error ? err.message : 'An unexpected error occurred' };
      } finally {
        setLoading(false);
      }
    },
    [uploadAvatarForUser],
  );

  const signIn = useCallback(async (usernameOrEmail: string, password: string) => {
    if (!isSupabaseConfigured()) {
      return { error: 'Cloud authentication is currently offline. Please use Guest Mode.' };
    }

    setLoading(true);
    try {
      const identifier = usernameOrEmail.trim();
      let emailToUse = identifier;

      if (!identifier.includes('@')) {
        const { data: resolvedEmail, error: rpcError } = await withSupabaseTimeout(
          supabase.rpc('get_email_by_username', { p_username: identifier }),
          5000,
        );

        if (rpcError) {
          console.warn('Username lookup RPC failed:', {
            code: rpcError.code,
            message: rpcError.message,
          });
          const code = rpcError.code ?? '';
          const msg = (rpcError.message || '').toLowerCase();
          if (code === 'PGRST202' || code === '42883') {
            return {
              error:
                'Username sign-in is not set up on the database yet. Please sign in with your email address.',
            };
          }
          if (code === '42501' || msg.includes('permission denied')) {
            return {
              error:
                'Username sign-in does not have database permission. Please sign in with your email address.',
            };
          }
          if (
            code === 'PGRST002' ||
            code === 'PGRST003' ||
            msg.includes('fetch') ||
            msg.includes('network') ||
            msg.includes('timed out') ||
            msg.includes('load failed')
          ) {
            return {
              error:
                'Unable to resolve username while backend is unreachable. Try signing in with email or Guest Mode.',
            };
          }
          return {
            error: 'Unable to look up username right now. Please sign in with your email address.',
          };
        }
        if (!resolvedEmail || typeof resolvedEmail !== 'string') {
          return { error: 'Invalid username or password' };
        }
        emailToUse = resolvedEmail;
      }

      const { data: signInData, error } = await withSupabaseTimeout(
        supabase.auth.signInWithPassword({
          email: emailToUse,
          password,
        }),
        6000,
      );

      if (error) {
        return { error: error.message };
      }
      if (signInData.user) {
        setUser(signInData.user);
        setIsGuest(false);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('isGuest');
        }
        void fetchProfile(signInData.user.id);
      }
      return { error: null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'An unexpected error occurred' };
    } finally {
      setLoading(false);
    }
  }, [fetchProfile]);

  const loginAsGuest = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('isGuest', 'true');
    }
    setIsGuest(true);
    setUser(null);
    setProfile(null);
  }, []);

  const updateProfile = useCallback(
    async (profileData: Partial<Profile> & { avatarFile?: File }) => {
      if (!user) return { error: 'No user logged in' };
      if (!isSupabaseConfigured()) {
        return { error: 'Cloud backend is offline; profile changes cannot be saved right now.' };
      }

      if (profileData.avatarFile) {
        const validationError = validateAvatarFile(profileData.avatarFile);
        if (validationError) return { error: validationError };
      }

      setProfileLoading(true);
      try {
        let avatarUrl = profileData.avatar_url;

        if (profileData.avatarFile) {
          const uploaded = await uploadAvatarForUser(user.id, profileData.avatarFile);
          if (uploaded.error || !uploaded.url) {
            return { error: `Failed to upload photo: ${uploaded.error || 'Unknown error'}` };
          }
          avatarUrl = uploaded.url;
        }

        // Explicitly whitelist editable columns (never allow role/id mass-assignment)
        const finalUpdateData: Record<string, unknown> = {
          updated_at: new Date().toISOString(),
        };
        if (profileData.full_name !== undefined) {
          const trimmedName = profileData.full_name.trim();
          if (!trimmedName) return { error: 'Full name cannot be empty.' };
          finalUpdateData.full_name = trimmedName;
        }
        if (profileData.username !== undefined) {
          const trimmedUsername = profileData.username.trim();
          if (trimmedUsername.length < 2) {
            return { error: 'Username must be at least 2 characters.' };
          }
          finalUpdateData.username = trimmedUsername;
        }
        if (profileData.major !== undefined) finalUpdateData.major = profileData.major.trim();
        if (profileData.gender !== undefined) finalUpdateData.gender = profileData.gender;
        if (profileData.bio !== undefined) finalUpdateData.bio = profileData.bio;
        if (avatarUrl !== undefined) finalUpdateData.avatar_url = avatarUrl;

        const { error: profileError } = await withSupabaseTimeout(
          supabase.from('profiles').update(finalUpdateData).eq('id', user.id),
          6000,
        );

        if (profileError) {
          if (
            profileError.code === '23505' &&
            profileError.message.toLowerCase().includes('username')
          ) {
            return { error: 'Username is already taken. Please choose another one.' };
          }
          return { error: profileError.message };
        }

        await fetchProfile(user.id, true);
        return { error: null };
      } catch (err: unknown) {
        return { error: err instanceof Error ? err.message : 'An unexpected error occurred' };
      } finally {
        setProfileLoading(false);
      }
    },
    [user, fetchProfile, uploadAvatarForUser],
  );

  const signOut = useCallback(async () => {
    signingOutRef.current = true;

    if (typeof window !== 'undefined') {
      localStorage.removeItem('isGuest');
      clearSupabaseAuthStorage();
      try {
        Object.keys(sessionStorage).forEach(key => {
          if (key.startsWith('cs_exam_session_')) {
            sessionStorage.removeItem(key);
          }
        });
      } catch {
        /* ignore storage errors */
      }
    }
    lastFetchedProfileRef.current = null;
    resetProgress();
    setIsGuest(false);
    setUser(null);
    setProfile(null);

    if (isSupabaseConfigured()) {
      try {
        await withSupabaseTimeout(supabase.auth.signOut(), 4000);
      } catch (err) {
        console.warn('Error signing out:', err);
      }
    }

    if (typeof window !== 'undefined') {
      window.location.href = '/auth/login';
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        profileLoading,
        isGuest,
        signUp,
        signIn,
        updateProfile,
        loginAsGuest,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
