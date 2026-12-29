import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

type CookieToSet = { name: string; value: string; options: CookieOptions };

const PUBLIC_PREFIXES = ['/login', '/signup', '/forgot-password', '/auth', '/verify', '/maintenance'];
const GUEST_ONLY = ['/login', '/signup', '/forgot-password'];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list: CookieToSet[]) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
  const isGuestOnly = GUEST_ONLY.some((p) => path === p || path.startsWith(`${p}/`));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  // Two-step verification: only users who turned it on are asked for a code.
  if (user && !['/mfa', '/auth', '/verify'].some((p) => path === p || path.startsWith(`${p}/`))) {
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level?.currentLevel === 'aal1' && level.nextLevel === 'aal2') {
      const url = request.nextUrl.clone();
      url.pathname = '/mfa';
      url.search = isGuestOnly ? '' : `?next=${encodeURIComponent(path)}`;
      const toCode = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => toCode.cookies.set(c));
      return toCode;
    }
  }
  if (user && isGuestOnly) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  // Maintenance mode: sign-in pages and document verification stay open.
  const open = ['/maintenance', '/mfa', '/login', '/auth', '/forgot-password', '/reset-password', '/verify']
    .some((p) => path === p || path.startsWith(`${p}/`));
  if (!open) {
    const { data: m } = await supabase.rpc('get_maintenance');
    if (m?.enabled) {
      const { data: isAdmin } = user ? await supabase.rpc('maintenance_is_admin') : { data: false };
      if (!isAdmin) {
        const url = request.nextUrl.clone();
        url.pathname = '/maintenance';
        url.search = '';
        const blocked = NextResponse.rewrite(url, { status: 503 });
        response.cookies.getAll().forEach((c) => blocked.cookies.set(c));
        return blocked;
      }
    }
  }
  return response;
}
