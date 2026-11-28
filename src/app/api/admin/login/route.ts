import { NextResponse } from 'next/server';
import { adminConfigured, checkCredentials } from '@/lib/adminAuth';
import { createSession, SESSION_COOKIE, SESSION_TTL_SECONDS } from '@/lib/adminSession';
import { ipOf, limited } from '@/lib/rateLimit';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!adminConfigured()) return NextResponse.json({ ok: false, error: 'Login admin belum dikonfigurasi di server.' }, { status: 503 });
  if (limited(`login:${ipOf(req)}`, 8, 10 * 60_000)) {
    return NextResponse.json({ ok: false, error: 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.' }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { username?: unknown; password?: unknown };
  const username = typeof body.username === 'string' ? body.username.slice(0, 100) : '';
  const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
  if (!(await checkCredentials(username, password))) {
    return NextResponse.json({ ok: false, error: 'Username atau password salah.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createSession(username), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
