import { NextResponse } from 'next/server';

// Gate for the private Social Studio at /studio. Fails closed: if STUDIO_PASSWORD
// is not set in the environment, the route answers 404 so it looks like it does not exist.
export const config = { matcher: ['/studio', '/studio/:path*'] };

const PRIVATE = { 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'private, no-store' };

function same(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function passwordFrom(req) {
  const h = req.headers.get('authorization') || '';
  if (!h.startsWith('Basic ')) return null;
  try {
    const bytes = Uint8Array.from(atob(h.slice(6)), (c) => c.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    const i = decoded.indexOf(':');
    return i < 0 ? null : decoded.slice(i + 1);
  } catch {
    return null;
  }
}

export function middleware(req) {
  const secret = process.env.STUDIO_PASSWORD;
  if (!secret) return new NextResponse('Not found', { status: 404, headers: PRIVATE });

  const given = passwordFrom(req);
  if (given === null || !same(given, secret)) {
    return new NextResponse('Password required', {
      status: 401,
      headers: { ...PRIVATE, 'WWW-Authenticate': 'Basic realm="Studio", charset="UTF-8"' },
    });
  }

  const path = req.nextUrl.pathname;
  const res = path === '/studio' || path === '/studio/'
    ? NextResponse.rewrite(new URL('/studio/index.html', req.url))
    : NextResponse.next();
  for (const [k, v] of Object.entries(PRIVATE)) res.headers.set(k, v);
  return res;
}
