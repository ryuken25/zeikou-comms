import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/adminAuth';
import { lookupLink } from '@/lib/youtube';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const { url } = ((await req.json().catch(() => ({}))) as { url?: string });
  if (!url || !/^https:\/\//.test(url) || url.length > 500) return NextResponse.json({ ok: false, error: 'Tempel link yang diawali https://' }, { status: 400 });
  return NextResponse.json({ ok: true, ...(await lookupLink(url)) });
}
