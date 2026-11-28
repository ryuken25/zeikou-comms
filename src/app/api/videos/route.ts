import { NextResponse } from 'next/server';
import { getContent } from '@/lib/content/store';
import { getTracks } from '@/lib/youtube';

export const dynamic = 'force-dynamic';

/** Public list, same data the page renders (hidden items left out). */
export async function GET() {
  const { content } = await getContent();
  const { tracks, live } = await getTracks(content);
  return NextResponse.json({ live, videos: tracks }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=600' } });
}
