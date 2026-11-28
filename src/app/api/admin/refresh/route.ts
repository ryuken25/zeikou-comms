import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { currentAdmin } from '@/lib/adminAuth';
import { FEED_TAG } from '@/lib/youtube';

export async function POST() {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  revalidateTag(FEED_TAG);
  revalidatePath('/');
  return NextResponse.json({ ok: true });
}
