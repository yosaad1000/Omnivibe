import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const EXACT_PUBLIC_PATHS = new Set(['/', '/pricing', '/learn']);
const PUBLIC_PATHS = ['/sign-in', '/sign-up', '/api/inngest', '/api/cashfree/webhook'];

function isPublicRoute(pathname: string) {
  return (
    EXACT_PUBLIC_PATHS.has(pathname) ||
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/__clerk') ||
    (!pathname.startsWith('/api/') &&
      !pathname.startsWith('/trpc/') &&
      /\.[a-zA-Z0-9]+$/.test(pathname)) // static files
  );
}

export default clerkMiddleware(async (auth, req) => {
  const { pathname } = req.nextUrl;

  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  const { userId } = await auth();

  if (!userId) {
    if (
      pathname.startsWith('/api/') ||
      pathname === '/api' ||
      pathname.startsWith('/trpc/') ||
      pathname === '/trpc'
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const signInUrl = new URL('/sign-in', req.url);
    signInUrl.searchParams.set('redirect_url', `${req.nextUrl.pathname}${req.nextUrl.search}`);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/__clerk/:path*',
    '/(api|trpc)(.*)',
  ],
};