import { getToken } from 'next-auth/jwt';
import { NextRequest, NextResponse } from 'next/server';

export async function proxy(request: NextRequest) {
  const secure = process.env.NEXTAUTH_URL?.startsWith('https://') ?? !!process.env.VERCEL;
  const name = secure ? '__Secure-next-auth.session-token' : 'next-auth.session-token';
  const cookies = request.cookies.getAll().filter(cookie =>
    cookie.name === name || cookie.name.startsWith(name + '.')
  );
  if (!cookies.length || await getToken({ req: request, cookieName: name })) {
    return NextResponse.next();
  }

  // Server components can read stale cookies but cannot expire them.
  // Remove all token chunks from both this render and future requests.
  for (const cookie of cookies) request.cookies.delete(cookie.name);
  const response = NextResponse.next({ request: { headers: request.headers } });
  for (const cookie of cookies) {
    response.cookies.set(cookie.name, '', {
      path: '/', maxAge: 0, httpOnly: true, sameSite: 'lax', secure,
    });
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|api/auth/callback/).*)'],
};
