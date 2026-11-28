import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const s = await currentAdmin();
  return NextResponse.json({ ok: Boolean(s), user: s?.u ?? null }, { headers: { 'Cache-Control': 'no-store' } });
}
