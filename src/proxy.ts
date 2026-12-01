import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isSupabaseConfigured, withSupabaseTimeout } from '@/lib/supabaseClient';
import { canManageQuestions, isAdmin } from '@/lib/rbac';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const isAdminRoute = request.nextUrl.pathname.startsWith('/admin');

  if (!isSupabaseConfigured()) {
    if (isAdminRoute) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  if (!isAdminRoute) {
    // Best-effort session cookie refresh with short timeout so paused Supabase never blocks pages
    try {
      await withSupabaseTimeout(supabase.auth.getUser(), 2500);
    } catch {
      // Ignore transient/paused Supabase errors on non-admin routes
    }
    return response;
  }

  // Admin routes fail closed if unauthenticated or not an admin
  try {
    const { data, error } = await withSupabaseTimeout(supabase.auth.getUser(), 4000);
    if (error || !data.user) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    const allowsModerator = request.nextUrl.pathname.startsWith('/admin/questions');
    const checkRole = allowsModerator ? canManageQuestions : isAdmin;

    if (checkRole(data.user)) {
      return response;
    }

    const { data: profile, error: profileError } = await withSupabaseTimeout(
      supabase.from('profiles').select('role').eq('id', data.user.id).single(),
      4000,
    );

    if (profileError || !profile || !checkRole(profile.role)) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    return response;
  } catch {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|assets/|data/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
